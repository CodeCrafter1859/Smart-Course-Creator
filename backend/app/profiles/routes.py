from typing import Annotated
from uuid import UUID

from anyio import CapacityLimiter
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from limits import RateLimitItemPerMinute
from starlette.concurrency import run_in_threadpool

from app.profiles.pictures import FORMATS, MAX_BYTES, encode_picture
from app.profiles.schema import ProfileDetails, ProfilePatch


def profile_router(service, identity, limiter):
    router = APIRouter(tags=["Profile"])
    Account = Annotated[tuple, Depends(identity)]
    upload_slots = CapacityLimiter(2)

    @router.get("/api/profile", response_model=ProfileDetails)
    def get_profile(account: Account):
        return service.details(account[0]["id"])

    @router.patch("/api/profile", response_model=ProfileDetails)
    def update_profile(body: ProfilePatch, account: Account):
        return service.details(account[0]["id"], body.model_dump(exclude_unset=True))

    @router.post(
        "/api/profile/picture",
        response_model=ProfileDetails,
        openapi_extra={
            "requestBody": {
                "required": True,
                "content": {
                    mime: {"schema": {"type": "string", "format": "binary"}}
                    for mime in FORMATS
                },
            }
        },
    )
    async def upload_picture(request: Request, account: Account):
        mime = request.headers.get("content-type", "").partition(";")[0].lower()
        if mime not in FORMATS:
            raise HTTPException(415, "Expected JPEG, PNG or WebP")
        uid = account[0]["id"]
        ip = request.client.host if request.client else "unknown"
        if not limiter.hit(
            RateLimitItemPerMinute(30), "picture-ip", ip
        ) or not limiter.hit(RateLimitItemPerMinute(10), "picture-account", uid):
            raise HTTPException(429, "Too many uploads. Try again later.")
        async with upload_slots:
            data = bytearray()
            async for chunk in request.stream():
                if len(data) + len(chunk) > MAX_BYTES:
                    raise HTTPException(413, "Picture exceeds 5 MiB")
                data.extend(chunk)
            encoded = await run_in_threadpool(encode_picture, bytes(data), mime)
            return await run_in_threadpool(service.set_picture, uid, encoded)

    @router.delete("/api/profile/picture", status_code=204)
    def delete_picture(account: Account):
        service.set_picture(account[0]["id"], None)
        return Response(status_code=204)

    @router.get(
        "/media/profile/{user_id}/profile.webp",
        responses={200: {"content": {"image/webp": {}}}},
        response_class=Response,
    )
    def read_picture(user_id: UUID, account: Account):
        if str(user_id) != account[0]["id"]:
            raise HTTPException(404, "Picture unavailable")
        return Response(
            service.picture(str(user_id)),
            media_type="image/webp",
            headers={"X-Content-Type-Options": "nosniff"},
        )

    return router

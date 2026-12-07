from test_auth_api import make_client


def test_startup_creates_media_layout_and_restores_missing_directory(tmp_path):
    media = tmp_path / "media"
    assert not media.exists()
    client, _ = make_client(tmp_path)
    with client:
        assert {path.name for path in media.iterdir()} == {"documents", "profile"}
        assert list((media / "profile").iterdir()) == []
        document = media / "documents" / "lesson.txt"
        document.write_text("saved lesson")

    (media / "profile").rmdir()
    restarted, _ = make_client(tmp_path)
    with restarted:
        assert (media / "profile").is_dir()
        assert document.read_text() == "saved lesson"

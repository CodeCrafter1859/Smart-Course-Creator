export function passwordStrength(password: string) {
  const criteria = [
    Array.from(password).length >= 8,
    /\p{Lu}/u.test(password),
    /\p{Ll}/u.test(password),
    /\p{Nd}/u.test(password),
    /[\p{P}\p{S}]/u.test(password),
  ]
  const score = criteria.filter(Boolean).length
  const levels = ['', 'Very weak', 'Weak', 'Fair', 'Good', 'Strong']
  const fills = ['', 'bg-red-600', 'bg-orange-600', 'bg-amber-500', 'bg-teal-600', 'bg-emerald-700']
  return { criteria, score, levels, fills }
}

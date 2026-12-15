export const MIN_RECAPTCHA_SCORE = 0.5;

export async function verifyRecaptchaToken(token: string, expectedAction: string) {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret || token.length === 0) return false;

  try {
    const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
      cache: "no-store",
    });
    if (!response.ok) return false;

    const result = (await response.json()) as { success?: boolean; action?: string; score?: number };
    return result.success === true && result.action === expectedAction &&
      typeof result.score === "number" && result.score >= MIN_RECAPTCHA_SCORE;
  } catch {
    return false;
  }
}

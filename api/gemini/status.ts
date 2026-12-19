export async function GET() {
  return new Response(
    JSON.stringify({
      serverKeyConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    }
  );
}

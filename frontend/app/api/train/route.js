export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  try {
    const res = await fetch("http://localhost:8000/train", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text();
      return new Response(
        JSON.stringify({ error: "Backend error", details: text }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const data = await res.json();
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "Failed to contact backend", details: String(err) }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}

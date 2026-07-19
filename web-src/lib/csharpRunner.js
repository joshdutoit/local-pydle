export async function runCSharp(code) {
  const response = await fetch("/api/run-csharp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ code }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.rawOutput || payload?.error?.message || "C# runner failed.");
  }
  return payload;
}

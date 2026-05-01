/**
 * DataNaija — Netlify Serverless Function
 * Route: /api/claude  (configured in netlify.toml)
 *
 * This function is the only place your Anthropic API key lives.
 * It never reaches the browser. The frontend calls this endpoint;
 * this function calls Anthropic and returns the response.
 */

exports.handler = async (event) => {
  // Only allow POST
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: { message: "Method not allowed" } }),
    };
  }

  // Validate API key is configured
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: { message: "ANTHROPIC_API_KEY is not set. Add it in Netlify → Site Settings → Environment Variables." },
      }),
    };
  }

  let body;
  try {
    body = JSON.parse(event.body);
  } catch {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: { message: "Invalid JSON in request body" } }),
    };
  }

  const { model, max_tokens, system, messages } = body;

  // Basic validation
  if (!messages || !Array.isArray(messages)) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: { message: "messages array is required" } }),
    };
  }

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: model || "claude-sonnet-4-20250514",
        max_tokens: max_tokens || 1200,
        system: system || "",
        messages,
      }),
    });

    const data = await response.json();

    return {
      statusCode: response.status,
      headers: {
        "Content-Type": "application/json",
        // Allow calls from your own domain only
        "Access-Control-Allow-Origin": process.env.SITE_URL || "*",
        "Access-Control-Allow-Headers": "Content-Type",
      },
      body: JSON.stringify(data),
    };
  } catch (err) {
    return {
      statusCode: 502,
      body: JSON.stringify({ error: { message: "Failed to reach Anthropic: " + err.message } }),
    };
  }
};

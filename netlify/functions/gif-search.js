// Proxies Giphy search so the API key stays server-side (GIPHY_API_KEY env var,
// set in the Netlify dashboard) and never ships to the browser. Returns just the
// first result's GIF URL — the client falls back to a text/emoji card if this
// returns null or isn't reachable at all (e.g. local mode opened without `netlify dev`).

exports.handler = async (event) => {
  const query = event.queryStringParameters && event.queryStringParameters.q;
  const apiKey = process.env.GIPHY_API_KEY;

  if (!query || !apiKey) {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: null }),
    };
  }

  try {
    const res = await fetch(
      `https://api.giphy.com/v1/gifs/search?api_key=${apiKey}&q=${encodeURIComponent(query)}&limit=1&rating=pg-13`
    );
    const data = await res.json();
    const url = data && data.data && data.data[0] ? data.data[0].images.fixed_height.url : null;
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" },
      body: JSON.stringify({ url }),
    };
  } catch (e) {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: null }),
    };
  }
};

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        }
      });
    }

    const url = new URL(request.url);
    const linkCode = url.searchParams.get('link_code');
    const chatId   = url.searchParams.get('chat_id');

    if (!linkCode || !chatId) {
      return new Response(JSON.stringify({ ok: false, description: 'Missing params' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    const combotUrl = `https://api.combot.org/v5/getInviteLinkDetails`
      + `?api_key=${env.COMBOT_API_KEY}`
      + `&chat_id=${encodeURIComponent(chatId)}`
      + `&link_code=${encodeURIComponent(linkCode)}`
      + `&limit=1`;

    try {
      const resp = await fetch(combotUrl);
      const data = await resp.json();
      return new Response(JSON.stringify(data), {
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      });
    } catch (err) {
      return new Response(JSON.stringify({ ok: false, description: err.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }
  }
};

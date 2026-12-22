// Passes slide commands ("next", "back", a slide number or "item" and its number) from the teleprompter to the slides computer.
// The random code is the only key. Nothing is stored.
import { DurableObject } from 'cloudflare:workers';

const CORS = {'Access-Control-Allow-Origin': '*'};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  async fetch(request) {
    if (request.method === 'POST') {
      const commands = await request.text();
      if (!/^(next|back|(item)?\d{1,3})( (next|back|(item)?\d{1,3})){0,19}$/.test(commands)) {
        return new Response('Bad request', {status: 400, headers: CORS});
      }
      const sockets = this.ctx.getWebSockets();
      for (const socket of sockets) socket.send(commands);
      return Response.json({receivers: sockets.length}, {headers: CORS});
    }
    const {0: client, 1: server} = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, {status: 101, webSocket: client});
  }
}

export default {
  fetch(request, env) {
    const code = new URL(request.url).pathname.slice(1);
    const socket = request.method === 'GET' && request.headers.get('Upgrade') === 'websocket';
    if (!/^[A-Z2-9]{10}$/.test(code) || !(socket || request.method === 'POST')) {
      return new Response('Not found', {status: 404, headers: CORS});
    }
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
  }
};

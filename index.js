const http = require('http');
const net = require('net');
const { WebSocketServer, createWebSocketStream } = require('ws');

const PORT = process.env.PORT || 3000;
const UUID = (process.env.UUID || 'd342d11e-d424-4583-b36e-524ab1f0afa4').replace(/-/g, '');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Hello World\n');
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  ws.once('message', (msg) => {
    const [VERSION] = msg;
    const id = msg.slice(1, 17);
    if (!id.every((v, i) => v === parseInt(UUID.substr(i * 2, 2), 16))) return;

    let i = msg.slice(17, 18).readUInt8() + 19;
    const port = msg.slice(i, (i += 2)).readUInt16BE(0);
    const ATYP = msg.slice(i, (i += 1)).readUInt8();

    let host = '';
    if (ATYP === 1) {
      host = msg.slice(i, (i += 4)).join('.');
    } else if (ATYP === 2) {
      host = new TextDecoder().decode(msg.slice(i + 1, (i += 1 + msg.slice(i, i + 1).readUInt8())));
    } else if (ATYP === 3) {
      host = msg.slice(i, (i += 16)).reduce((s, b, idx, arr) => (idx % 2 ? s.concat(arr.slice(idx - 1, idx + 1)) : s), [])
        .map((b) => b.readUInt16BE(0).toString(16)).join(':');
    }

    ws.send(new Uint8Array([VERSION, 0]));
    const duplex = createWebSocketStream(ws);
    const socket = net.connect({ host, port }, function () {
      this.write(msg.slice(i));
      duplex.on('error', () => {}).pipe(this).on('error', () => {}).pipe(duplex);
    });
    socket.on('error', () => {});
  });
  ws.on('error', () => {});
});

server.listen(PORT, () => console.log(`Server running on port ${PORT}`));

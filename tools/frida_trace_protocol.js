// Frida tracer for Teens protocol/readmarks/typing/analytics.
// Run on a jailbroken device against Teens, or embed FridaGadget into a re-signed IPA.

'use strict';

const SEND_METHODS = [
  '- sendData:withCommand:callback:',
  '- sendData:withCommand:serializeBlock:resultBlock:',
  '- sendData:withCommand:mapResultTo:',
  '- sendData:withCommand:retry:mapResultTo:',
  '- sendData:withCommand:retry:callback:',
];

function hookClient() {
  const cls = ObjC.classes.TEENSMessengerClient;
  if (!cls) return console.log('[*] TEENSMessengerClient not found (module not loaded yet?)');
  for (const sel of SEND_METHODS) {
    const m = cls[sel];
    if (!m) continue;
    Interceptor.attach(m.implementation, {
      onEnter(args) {
        // ObjC: args[0]=self, args[1]=SEL, args[2]=data, args[3]=command(unsigned short S24)
        const opcode = args[3].toInt32() & 0xffff;
        console.log(`[SEND] ${sel} opcode=${opcode} (0x${opcode.toString(16)})`);
      }
    });
  }
}

function hookGhostPoints() {
  const typing = ObjC.classes.TEENSTypingService;
  if (typing) {
    const m = typing['- userDidTypeInChat:type:'];
    if (m) Interceptor.attach(m.implementation, {
      onEnter(args) { console.log(`[TYPING] userDidTypeInChat:${args[2]} type=${args[3].toInt32()}`); }
    });
  }
  const rmt = ObjC.classes.TEENSReadMarkTask;
  if (rmt) {
    const m = rmt['- performWorkSignal'];
    if (m) Interceptor.attach(m.implementation, {
      onEnter() { console.log('[READ] TEENSReadMarkTask performWorkSignal'); }
    });
  }
}

function hookStats() {
  const st = ObjC.classes.TEENSStatisticsService;
  if (!st) return;
  for (const sel of ['- _sendPendingEntriesWithFilterKeys:', '- _sendEntriesWithFilterKeys:completion:']) {
    const m = st[sel];
    if (m) Interceptor.attach(m.implementation, {
      onEnter() { console.log(`[STATS] ${sel}`); }
    });
  }
}

setImmediate(function () {
  if (!ObjC.available) return console.log('ObjC runtime unavailable');
  hookClient();
  hookGhostPoints();
  hookStats();
  console.log('[*] Hooks installed. Filter by [SEND] while opening chats, typing, reading messages.');
});

import makeZerofish from '../node_modules/@lichess-org/zerofish/dist/zerofish.js';

export const PRESET_NETS = {
  'evilgyal-6': {
    key: 'evilgyal-6',
    label: 'Evil Gyal v6',
    url: './weights/evilgyal-6.pb',
  },
  'goodgyal-5': {
    key: 'goodgyal-5',
    label: 'Good Gyal v5',
    url: './weights/goodgyal-5.pb',
  },
  'tinygyal-8': {
    key: 'tinygyal-8',
    label: 'Tiny Gyal v8',
    url: './weights/tinygyal-8.pb',
  },
};

export class Lc0Engine {
  constructor() {
    this.zerofish = null;
    this.weightCache = new Map();
    this.customNets = new Map();
    this.searchChain = Promise.resolve();
  }

  static checkEnvironment() {
    if (window.location.protocol === 'file:') {
      return {
        ok: false,
        reason: 'Opened via file://. Start the local server with "npm start" and open http://127.0.0.1:3000 so WebAssembly workers and SharedArrayBuffer work.',
      };
    }
    if (!window.crossOriginIsolated || typeof SharedArrayBuffer === 'undefined') {
      return {
        ok: false,
        reason: 'Browser is not Cross-Origin Isolated (SharedArrayBuffer unavailable). Run "npm start" (COOP/COEP headers enabled) and open http://127.0.0.1:3000.',
      };
    }
    return { ok: true };
  }

  async init() {
    if (this.zerofish) return this.zerofish;
    const distBase = new URL('../node_modules/@lichess-org/zerofish/dist/', import.meta.url);
    this.zerofish = await makeZerofish({
      locator: (file) => new URL(file, distBase).href,
    });
    // Standard chess castling notation (e1g1 / e8g8) instead of Chess960 (e1h1 / e8h8)
    this.zerofish.all?.('setoption name UCI_Chess960 value false');
    return this.zerofish;
  }

  registerCustomNet(fileName, bytes) {
    const key = `custom:${fileName}`;
    this.customNets.set(key, {
      key,
      label: fileName,
      bytes,
    });
    this.weightCache.set(key, bytes);
    return key;
  }

  getNetDescriptor(netKey) {
    if (this.customNets.has(netKey)) {
      const custom = this.customNets.get(netKey);
      return {
        key: custom.key,
        fetch: async () => custom.bytes,
      };
    }
    const preset = PRESET_NETS[netKey] ?? PRESET_NETS['evilgyal-6'];
    return {
      key: preset.key,
      fetch: async () => {
        if (this.weightCache.has(preset.key)) {
          return this.weightCache.get(preset.key);
        }
        const resp = await fetch(preset.url);
        if (!resp.ok) {
          throw new Error(`Failed to load Lc0 weights (${resp.status} ${resp.statusText})`);
        }
        const bytes = new Uint8Array(await resp.arrayBuffer());
        this.weightCache.set(preset.key, bytes);
        return bytes;
      },
    };
  }

  async preloadNet(netKey) {
    const desc = this.getNetDescriptor(netKey);
    await desc.fetch();
  }

  async analyze({ moves, netKey, nodes = 64, multipv = 1 }) {
    const task = this.searchChain.then(async () => {
      const engine = await this.init();
      const net = this.getNetDescriptor(netKey);
      const t0 = performance.now();
      const result = await engine.goZero(
        { moves },
        {
          net,
          nodes,
          multipv,
        }
      );
      const elapsedMs = Math.round(performance.now() - t0);
      return { ...result, elapsedMs };
    });
    this.searchChain = task.catch(() => {});
    return task;
  }

  stop() {
    this.zerofish?.stop();
  }

  reset() {
    this.zerofish?.reset();
  }
}

export async function readWeightFile(file) {
  const buf = await file.arrayBuffer();
  const isGzip = file.name.toLowerCase().endsWith('.gz');
  if (!isGzip) {
    return new Uint8Array(buf);
  }
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser does not support in-browser .gz decompression. Please upload an uncompressed .pb file.');
  }
  const stream = new Response(buf).body.pipeThrough(new DecompressionStream('gzip'));
  const decompressed = await new Response(stream).arrayBuffer();
  return new Uint8Array(decompressed);
}

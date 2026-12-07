// Loaded on demand (dynamic import) when the scanner opens, so the main bundle stays small.
// iOS Safari has no native BarcodeDetector, so this uses the ZXing WebAssembly ponyfill everywhere.
import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill'
// Self-hosted (and precached by the service worker) instead of the default CDN, so scanning works offline.
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
  },
})

/** Grocery barcodes only: faster and fewer false reads than scanning every format. */
export const RETAIL_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const

export function createDetector(): BarcodeDetector {
  return new BarcodeDetector({ formats: [...RETAIL_FORMATS] })
}

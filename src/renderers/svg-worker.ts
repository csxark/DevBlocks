/// <reference lib="webworker" />
import { installRenderWorker } from "@devblocks/renderer-svg/browser";
import { svgAssetUrls } from "./svg-assets";

installRenderWorker(self as unknown as Parameters<typeof installRenderWorker>[0], svgAssetUrls);

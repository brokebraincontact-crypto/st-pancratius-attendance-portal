// Client-only face recognition helpers using @vladmandic/face-api
// Models are loaded from CDN so the deployed app works without bundling large binaries.

export type FaceApi = typeof import('@vladmandic/face-api');

let faceapiPromise: Promise<FaceApi> | null = null;
let modelsLoaded = false;
let modelsLoading: Promise<void> | null = null;

const MODEL_BASE = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model';

export async function getFaceApi(): Promise<FaceApi> {
  if (!faceapiPromise) {
    faceapiPromise = import('@vladmandic/face-api');
  }
  return faceapiPromise;
}

export async function loadFaceModels(): Promise<void> {
  if (modelsLoaded) return;
  if (modelsLoading) return modelsLoading;
  modelsLoading = (async () => {
    const faceapi = await getFaceApi();
    const base = MODEL_BASE;
    await Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromUri(base),
      faceapi.nets.faceLandmark68Net.loadFromUri(base),
      faceapi.nets.faceRecognitionNet.loadFromUri(base),
    ]);
    modelsLoaded = true;
  })();
  return modelsLoading;
}

export function isFaceModelsLoaded() {
  return modelsLoaded;
}

export async function getFaceDescriptor(
  input: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement
): Promise<Float32Array | null> {
  const faceapi = await getFaceApi();
  await loadFaceModels();
  const detection = await faceapi
    .detectSingleFace(input)
    .withFaceLandmarks()
    .withFaceDescriptor();
  if (!detection) return null;
  return detection.descriptor;
}

export async function getFaceDescriptorFromDataUrl(dataUrl: string): Promise<Float32Array | null> {
  const faceapi = await getFaceApi();
  await loadFaceModels();
  const img = await faceapi.fetchImage(dataUrl);
  const detection = await faceapi
    .detectSingleFace(img)
    .withFaceLandmarks()
    .withFaceDescriptor();
  if (!detection) return null;
  return detection.descriptor;
}

export function descriptorToArray(descriptor: Float32Array): number[] {
  return Array.from(descriptor);
}

export function arrayToDescriptor(arr: number[]): Float32Array {
  return new Float32Array(arr);
}

export async function compareDescriptors(
  a: number[] | Float32Array,
  b: number[] | Float32Array
): Promise<{ distance: number; match: boolean; score: number }> {
  const faceapi = await getFaceApi();
  const da = a instanceof Float32Array ? a : new Float32Array(a);
  const db = b instanceof Float32Array ? b : new Float32Array(b);
  const distance = faceapi.euclideanDistance(da, db);
  // face-api default threshold is 0.6. Lower distance = better match.
  const threshold = 0.5;
  const match = distance <= threshold;
  // Convert to a friendly 0-100 score
  const score = Math.max(0, Math.min(100, Math.round((1 - distance) * 100)));
  return { distance, match, score };
}

export const FACE_MATCH_THRESHOLD = 0.5;

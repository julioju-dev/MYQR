// pngjs est installé avec « qrcode » (sa dépendance) ; seule la lecture synchrone sert ici.
declare module 'pngjs' {
  interface ImagePng {
    width: number;
    height: number;
    data: Buffer;
  }
  const pngjs: { PNG: { sync: { read(buffer: Buffer): ImagePng } } };
  export default pngjs;
}

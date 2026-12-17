export type QRContentType =
  | 'url'
  | 'text'
  | 'wifi'
  | 'vcard'
  | 'email'
  | 'phone'
  | 'whatsapp';

export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

export type ModuleShape = 'square' | 'rounded' | 'dots' | 'diamond' | 'bars';
export type EyeFrameShape = 'square' | 'rounded' | 'circle' | 'leaf';
export type EyePupilShape = 'square' | 'rounded' | 'circle' | 'diamond';

export type GradientType = 'solid' | 'linear-diagonal' | 'linear-vertical' | 'radial';
export type LogoFrameShape = 'none' | 'square' | 'rounded' | 'circle';
export type OuterFrameStyle = 'none' | 'bottom-tag' | 'top-tag' | 'card';
export type CanvasBackdrop = 'light' | 'dark' | 'checker';

export interface QRContentData {
  type: QRContentType;
  url: string;
  text: string;
  wifi: {
    ssid: string;
    password: string;
    encryption: 'WPA' | 'WEP' | 'nopass';
    hidden: boolean;
  };
  vcard: {
    firstName: string;
    lastName: string;
    organization: string;
    title: string;
    phone: string;
    email: string;
    website: string;
  };
  email: {
    to: string;
    subject: string;
    body: string;
  };
  phone: string;
  whatsapp: {
    number: string;
    message: string;
  };
}

export interface QRStyleConfig {
  errorCorrection: ErrorCorrectionLevel;
  moduleShape: ModuleShape;
  eyeFrameShape: EyeFrameShape;
  eyePupilShape: EyePupilShape;
  gradientType: GradientType;
  fgColor: string;
  fgColorSecondary: string;
  customEyeColor: boolean;
  eyeColor: string;
  bgColor: string;
  transparentBg: boolean;
  quietZone: number; // modules (1 to 6)
}

export interface QRLogoConfig {
  enabled: boolean;
  dataUrl: string | null;
  name: string;
  aspectRatio: number; // width / height
  x: number; // 0 to 100 (% of matrix width)
  y: number; // 0 to 100 (% of matrix height)
  size: number; // 8 to 42 (% of matrix width)
  rotation: number; // -180 to 180 degrees
  opacity: number; // 20 to 100%
  frameShape: LogoFrameShape;
  frameColor: string;
  framePadding: number; // 0 to 24
  excavate: boolean; // hide QR modules underneath logo
}

export interface QROuterFrameConfig {
  style: OuterFrameStyle;
  label: string;
  bgColor: string;
  textColor: string;
}

export interface QRProjectConfig {
  id: string;
  name: string;
  content: QRContentData;
  style: QRStyleConfig;
  logo: QRLogoConfig;
  outerFrame: QROuterFrameConfig;
}

export interface SavedQRProject extends QRProjectConfig {
  updatedAt: string;
  previewDataUrl?: string;
}

export interface ScanVerificationResult {
  scannable: boolean;
  decodedText: string | null;
  moduleCount: number;
  logoCoveragePct: number;
  touchesFinder: boolean;
  contrastRatio: number;
  warning: string | null;
}

export type WorkspaceTab = 'editor' | 'templates' | 'history' | 'verify';
export type EditorSection = 'content' | 'logo' | 'style';

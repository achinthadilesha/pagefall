export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type BlurStyle = 'blur' | 'pixelate' | 'redact';
export type StrokeName = 'thin' | 'medium' | 'bold';

/**
 * Annotation geometry is in image pixels. Sizes that the UI shows in CSS px (stroke width, font size,
 * step size) are stored in CSS px and multiplied by the capture's scale when drawn.
 */
interface Base {
  id: string;
  hidden?: boolean;
}

export type Annotation =
  | (Base & {
      kind: 'arrow';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
      stroke: number;
    })
  | (Base & {
      kind: 'rect' | 'ellipse';
      x: number;
      y: number;
      w: number;
      h: number;
      color: string;
      stroke: number;
    })
  | (Base & {
      kind: 'pen' | 'highlighter';
      points: number[];
      color: string;
      stroke: number;
      opacity: number;
    })
  | (Base & {
      kind: 'text';
      x: number;
      y: number;
      text: string;
      color: string;
      size: number;
      labelBg: boolean;
    })
  | (Base & { kind: 'step'; x: number; y: number; n: number; color: string })
  | (Base & {
      kind: 'blur';
      x: number;
      y: number;
      w: number;
      h: number;
      style: BlurStyle;
      strength: number;
    });

export type AnnotationKind = Annotation['kind'];

export type ToolId =
  | 'select'
  | 'crop'
  | 'arrow'
  | 'rect'
  | 'ellipse'
  | 'pen'
  | 'highlighter'
  | 'text'
  | 'step'
  | 'blur';

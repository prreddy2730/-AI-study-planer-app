export const chapters: string[];
export const lessons: { name:string; topic:string; icon:string; hue:string; question:string; answers:string[]; correct:number; detail:string }[];
export const duration:number;
export type Sample={subject:number; minutes:number; answer:number|null; completed:boolean; fraction:number};
export function draw(canvas:HTMLCanvasElement,t:number,interactive?:Sample|null):void;

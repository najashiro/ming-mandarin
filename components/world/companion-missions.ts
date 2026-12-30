import type { LineId } from './lines';

// Each partner knows a different part of the exchange. The other role's clues
// are never displayed. Seats determine the prompts. Each student speaks with
// their avatar's voice, and the practice partner keeps the NPC recordings.
type Prompt = [clue: string, answer: LineId, alt1: LineId, alt2: LineId];
type Script = { title: string; level: string; roles: [string, string]; prize: number; turns: Prompt[] };
export const missions: Record<'intro' | 'market', Script> = {
  intro: {
    title: 'Conoce a un nuevo amigo',
    level: 'L1–2',
    roles: ['Ma Dawei', 'Mary'],
    prize: 20,
    turns: [
      ['Saluda a tu compañera.', 'introHello', 'thanks', 'goodbye'],
      ['Devuélvele el saludo.', 'hi', 'gladToo', 'goodbye'],
      ['Preséntate y pregunta su nombre.', 'askName', 'askStudy', 'askCountry'],
      ['Tu personaje se llama Mary.', 'mary', 'libo', 'alsoChinese'],
      ['Averigua de qué país es.', 'askCountry', 'askStudy', 'askName'],
      ['Tu personaje es de Perú.', 'peru', 'spain', 'mexico'],
      ['Dile que te alegra conocerla.', 'glad', 'askStudy', 'thanks'],
      ['Dile que también te alegra.', 'gladToo', 'alsoChinese', 'youreWelcome'],
    ],
  },
  market: {
    title: 'Fresas para dos',
    level: 'L7',
    roles: ['Vendedor', 'Cliente'],
    prize: 15,
    turns: [
      ['Recibe a tu cliente y pregúntale qué desea.', 'l7t1', 'askCountry', 'welcome'],
      ['Pregunta el precio de las fresas.', 'l7t8', 'price', 'pay'],
      ['Hoy cuestan ¥16 por medio kilo.', 'l7t9', 'l7t5', 'l7t13'],
      ['Ofrece ¥14 por medio kilo.', 'l7t12', 'l7t10', 'price'],
      ['Tu última oferta es ¥30 por un kilo.', 'l7t13', 'l7t5', 'l7t9'],
      ['El acuerdo te conviene. Pide un kilo de fresas.', 'buyTwo', 'l7t8', 'price'],
      ['Acepta el pedido.', 'okay', 'l7t1', 'l7t5'],
      ['Paga al vendedor.', 'pay', 'l7t10', 'cheaper'],
      ['Agradece la compra.', 'thanks', 'askName', 'l7t1'],
      ['Responde a su agradecimiento.', 'youreWelcome', 'bargain', 'l7t8'],
    ],
  },
};
export type Cooperation = keyof typeof missions;
export type Activity = Cooperation | 'chat' | 'voice';
export function isActivity(input: unknown): input is Activity {
  return input === 'chat' || input === 'voice' || input === 'intro' || input === 'market';
}
export function isQuest(activity: Activity): activity is Cooperation {
  return activity === 'intro' || activity === 'market';
}
export function choices(prompt: Prompt, session: string, turn: number) {
  const result = [prompt[1], prompt[2], prompt[3]];
  const index = (session.charCodeAt(turn % session.length) + 2 * turn) % 3;
  return [...result.slice(index), ...result.slice(0, index)];
}
export function cleanChat(value: unknown) {
  if (typeof value !== 'string' || value.length > 400) return '';
  const text = value
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .trim();
  return [...text].length > 160 ? '' : text;
}

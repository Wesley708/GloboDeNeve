export interface WheelSlice {
  id: string;
  label: string;
  color: string;
  textColor: string;
}

export const FESTIVE_PALETTE: Array<{ bg: string; text: string }> = [
  { bg: '#b91c22', text: '#fff8ec' },
  { bg: '#0c6e37', text: '#fff8ec' },
  { bg: '#e8dec8', text: '#1a120e' },
  { bg: '#961218', text: '#fff8ec' },
  { bg: '#0e592f', text: '#fff8ec' },
  { bg: '#dfd3bc', text: '#1a120e' },
];

export const DEFAULT_WHEEL_SLICES: WheelSlice[] = [
  {
    id: 'item-1',
    label: 'Troca de Presente com Quem Quiser 🔄',
    color: '#b91c22',
    textColor: '#fff8ec',
  },
  {
    id: 'item-2',
    label: 'Protege Seu Presente (Imune a Trocas) 🛡️',
    color: '#0c6e37',
    textColor: '#fff8ec',
  },
  {
    id: 'item-3',
    label: 'Abre o Presente Agora 🎁',
    color: '#e8dec8',
    textColor: '#1a120e',
  },
  {
    id: 'item-4',
    label: 'Espia 1 Presente Antes da Hora 👀',
    color: '#961218',
    textColor: '#fff8ec',
  },
  {
    id: 'item-5',
    label: 'Troca com o Presente da Sua Direita ➡️',
    color: '#0e592f',
    textColor: '#fff8ec',
  },
  {
    id: 'item-6',
    label: 'Obriga Dois Jogadores a Trocarem 🔀',
    color: '#dfd3bc',
    textColor: '#1a120e',
  },
  {
    id: 'item-7',
    label: 'Ganha um Vale-Chocolate Bônus 🍫',
    color: '#b91c22',
    textColor: '#fff8ec',
  },
  {
    id: 'item-8',
    label: 'Escolhe Quem Abre o Próximo 👉',
    color: '#0c6e37',
    textColor: '#fff8ec',
  },
];

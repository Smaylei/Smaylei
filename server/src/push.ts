// Notificações no celular (com o app fechado) pelo serviço de push da Expo: o app registra o
// "token" do aparelho e o servidor manda a mensagem; a Expo entrega pelo Firebase (Android) e
// pela Apple (iPhone). Sem chave: o envio é aberto, e só quem tem o token do aparelho consegue usá-lo.

export type Push = { token: string; titulo: string; corpo: string; url?: string };

const API = 'https://exp.host/--/api/v2/push/send';

/** Envia (até 100 por chamada) e devolve os tokens que não valem mais (app desinstalado). */
export async function enviarPush(lista: Push[]): Promise<string[]> {
  const invalidos: string[] = [];
  for (let i = 0; i < lista.length; i += 100) {
    const lote = lista.slice(i, i + 100);
    const r = await fetch(API, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'MOVI/1.0' },
      body: JSON.stringify(
        lote.map((m) => ({
          to: m.token, title: m.titulo, body: m.corpo, data: m.url ? { url: m.url } : {},
          sound: 'default', priority: 'high', channelId: 'movi',
        })),
      ),
    }).catch(() => null);
    const d = ((await r?.json().catch(() => null)) ?? null) as { data?: { status: string; details?: { error?: string } }[] } | null;
    d?.data?.forEach((x, k) => {
      if (x.status === 'error' && x.details?.error === 'DeviceNotRegistered') invalidos.push(lote[k].token);
    });
  }
  return invalidos;
}

/** Estado de uma corrida que gera aviso: situação + pago + chegou ao destino. */
export const ESTADO_CORRIDA = `status || CASE WHEN pago_em IS NULL THEN '' ELSE ':p' END || CASE WHEN chegou_destino_em IS NULL THEN '' ELSE ':d' END`;
export const partes = (e: unknown) => {
  const s = String(e ?? '');
  return { status: s.split(':')[0], pago: s.includes(':p'), destino: s.includes(':d') };
};

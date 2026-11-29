// Notificações no celular com o app fechado (push da Expo): registra o aparelho de quem está logado
// no servidor do MOVI e, ao tocar na notificação, abre a tela certa (corrida, pedido, chat…).
// Android precisa do Firebase no build (google-services.json); sem ele, o app segue só com os
// avisos de quando está aberto, sem erro para a pessoa.
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { api, lerToken } from './api';

export type PapelPush = 'cliente' | 'motorista' | 'lojista';

/** Aparelho registrado (o motorista deixa de usar o aviso local de "nova corrida" para não repetir). */
export const push = { ativo: false, token: null as string | null };

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** Pede permissão, pega o token do aparelho e registra no servidor para este perfil. */
export async function registrarPush(papel: PapelPush) {
  if (Platform.OS === 'web' || !(await lerToken(papel))) return;
  try {
    if (Platform.OS === 'android')
      await Notifications.setNotificationChannelAsync('movi', {
        name: 'Corridas e pedidos',
        importance: 7, // AndroidImportance.MAX: aparece no topo da tela, com som
        sound: 'default',
        vibrationPattern: [0, 250, 200, 250],
      });
    let perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && perm.canAskAgain) perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await api(papel, '/v2/eu/push', { method: 'POST', corpo: { token, plataforma: Platform.OS } });
    push.ativo = true;
    push.token = token;
  } catch {
    // Sem Firebase (Android), emulador ou sem internet: fica com os avisos do app aberto.
  }
}

/** Ao sair da conta: este aparelho deixa de receber os avisos dela. */
export async function removerPush(papel: PapelPush) {
  if (!push.token) return;
  await api(papel, '/v2/eu/push', { method: 'DELETE', corpo: { token: push.token } }).catch(() => {});
  push.ativo = false;
}

/** Toque na notificação: abre a tela que veio junto (a do app fechado também). */
export function ouvirToques() {
  if (Platform.OS === 'web') return () => {};
  const abrir = (r: Notifications.NotificationResponse | null) => {
    const url = r?.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/')) setTimeout(() => router.push(url as never), 300);
    // Uma vez só: na próxima abertura do app não volta para a mesma tela.
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
  };
  Notifications.getLastNotificationResponseAsync().then(abrir).catch(() => {});
  const sub = Notifications.addNotificationResponseReceivedListener(abrir);
  return () => sub.remove();
}

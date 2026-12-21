import { chatNoticeRoute, readChatPushNotice } from '../webPushNotices';

const notice = { chatMessageId: 'm1', channel: 'private', threadKey: 'private:5:9', recipientSessionId: 's1' };

describe('avisos de chat do push web', () => {
  it('aceita só avisos completos e descarta campos extras', () => {
    expect(readChatPushNotice({ ...notice, body: 'texto', modo: 'chat' })).toEqual(notice);
    expect(readChatPushNotice({ ...notice, recipientSessionId: '' })).toBeNull();
    expect(readChatPushNotice({ ...notice, threadKey: 3 })).toBeNull();
    expect(readChatPushNotice(null)).toBeNull();
    expect(readChatPushNotice('chat')).toBeNull();
  });
  it('abre a conversa privada com a outra pessoa, como no aviso nativo', () => {
    expect(chatNoticeRoute(notice, 5)).toEqual({ pathname: '/conversas', params: { channel: 'private', messageId: 'm1', target: '9' } });
    expect(chatNoticeRoute(notice, 9).params).toMatchObject({ target: '5' });
  });
  it('loja e grupo abrem só pelo canal', () => {
    expect(chatNoticeRoute({ ...notice, channel: 'store', threadKey: 'store:5' }, 5)).toEqual({ pathname: '/conversas', params: { channel: 'store', messageId: 'm1' } });
    expect(chatNoticeRoute({ ...notice, channel: 'group', threadKey: 'group' }, 5).params).not.toHaveProperty('target');
  });
});

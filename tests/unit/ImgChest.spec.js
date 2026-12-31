jest.mock('@/CorsProxy', () => ({
  __esModule: true,
  default: { request: jest.fn() }
}));

import CorsProxy from '@/CorsProxy';
import ImgChest from '@/ImgChest';

const makeFile = (name, size = 4) => new File([new Uint8Array(size)], name, { type: 'image/png' });

const jsonResponse = (payload, ok = true, status = 200) =>
    Promise.resolve({ ok, status, json: () => Promise.resolve(payload) });

describe('ImgChest', () => {
  beforeEach(() => {
    CorsProxy.request.mockReset();
  });

  it('rejects a missing token', () => {
    expect(() => ImgChest.authHeaders('')).toThrow('Missing Image Chest token');
  });

  it('createPost sends the bearer token, title, privacy and the first images', async () => {
    CorsProxy.request.mockReturnValue(jsonResponse({ data: { id: 'abc123' } }));
    const post = await ImgChest.createPost('tok', 'My Series', 'public', [makeFile('a.png')]);
    expect(post.id).toBe('abc123');
    const [method, url, body, headers] = CorsProxy.request.mock.calls[0];
    expect(method).toBe('POST');
    expect(url).toBe('https://api.imgchest.com/v1/post');
    expect(headers).toEqual({ Authorization: 'Bearer tok' });
    expect(body.get('title')).toBe('My Series');
    expect(body.get('privacy')).toBe('public');
    expect(body.getAll('images[]')).toHaveLength(1);
  });

  it('createPost rejects when no images are given', async () => {
    await expect(ImgChest.createPost('tok', 'T', 'public', []))
        .rejects.toThrow('No files selected');
    expect(CorsProxy.request).not.toHaveBeenCalled();
  });

  it('falls back to hidden privacy for unknown values', async () => {
    CorsProxy.request.mockReturnValue(jsonResponse({ data: { id: 'abc' } }));
    await ImgChest.createPost('tok', 'T', 'whatever', [makeFile('a.png')]);
    expect(CorsProxy.request.mock.calls[0][2].get('privacy')).toBe('hidden');
  });

  it('maps 401 to an invalid token error', async () => {
    CorsProxy.request.mockReturnValue(jsonResponse({}, false, 401));
    await expect(ImgChest.createPost('tok', 'T', 'public', [makeFile('a.png')]))
        .rejects.toThrow('Invalid or expired Image Chest token');
  });

  it('sortedLinks returns the post images in upload order', () => {
    const post = { images: [
      { position: 3, link: 'c' }, { position: 1, link: 'a' }, { position: 2, link: 'b' }
    ] };
    expect(ImgChest.sortedLinks(post)).toEqual(['a', 'b', 'c']);
    expect(ImgChest.sortedLinks(post, 2)).toEqual(['b', 'c']);
  });

  it('addImages returns the last images sorted by position', async () => {
    CorsProxy.request.mockReturnValue(jsonResponse({
      data: { images: [
        { position: 3, link: 'c' }, { position: 1, link: 'a' }, { position: 2, link: 'b' }
      ] }
    }));
    const images = await ImgChest.addImages('tok', 'p1', [makeFile('a.png'), makeFile('b.png')]);
    expect(CorsProxy.request.mock.calls[0][1]).toBe('https://api.imgchest.com/v1/post/p1/add');
    expect(images.map(i => i.link)).toEqual(['b', 'c']);
  });

  it('uploads in batches of 20 and keeps the file order', async () => {
    let call = 0;
    CorsProxy.request.mockImplementation((method, url, body) => {
      call++;
      const count = body.getAll('images[]').length;
      const images = Array.from({ length: count }, (_, i) => ({ position: i + 1, link: 'u' + call + '-' + i }));
      return jsonResponse({ data: { images } });
    });
    const files = Array.from({ length: 25 }, (_, i) => makeFile('f' + i + '.png'));
    const links = await ImgChest.uploadFiles('tok', 'p1', files);
    expect(CorsProxy.request).toHaveBeenCalledTimes(2);
    expect(links).toHaveLength(25);
    expect(links[0]).toBe('u1-0');
    expect(links[24]).toBe('u2-4');
  });

  it('rejects files larger than 20 MB', () => {
    expect(() => ImgChest.validateFiles([{ name: 'big.png', size: 21 * 1024 * 1024 }]))
        .toThrow('larger than 20 MB');
  });

  it('keeps already uploaded links on a mid-upload failure', async () => {
    let call = 0;
    CorsProxy.request.mockImplementation((method, url, body) => {
      call++;
      if (call === 1) {
        const count = body.getAll('images[]').length;
        return jsonResponse({
          data: { images: Array.from({ length: count }, (_, i) => ({ position: i + 1, link: 'ok' + i })) }
        });
      }
      return jsonResponse({ message: 'boom' }, false, 500);
    });
    const files = Array.from({ length: 25 }, (_, i) => makeFile('f' + i + '.png'));
    let caught = null;
    try {
      await ImgChest.uploadFiles('tok', 'p1', files);
    } catch (e) {
      caught = e;
    }
    expect(caught).not.toBeNull();
    expect(caught.message).toBe('boom');
    expect(caught.links).toHaveLength(20);
  });
});

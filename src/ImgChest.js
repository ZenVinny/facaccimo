import CorsProxy from "./CorsProxy";

const API_BASE = 'https://api.imgchest.com/v1';
// Image Chest limits: 20 MB per file, 20 files per request.
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_FILES_PER_REQUEST = 20;
// Uploads are slow: allow more time than a plain API call.
const UPLOAD_TIMEOUT_MS = 180000;
const PRIVACY_VALUES = ['public', 'hidden', 'secret'];

/**
 * Thin client for the Image Chest API (https://imgchest.com/docs/api/1.0).
 * A personal access token is sent as "Authorization: Bearer <token>".
 */
export default class ImgChest {
  static MAX_FILE_BYTES = MAX_FILE_BYTES;
  static MAX_FILES_PER_REQUEST = MAX_FILES_PER_REQUEST;
  static PRIVACY_VALUES = PRIVACY_VALUES;
  static DEFAULT_PRIVACY = 'hidden';
  // localStorage keys shared with the settings modal.
  static TOKEN_STORAGE_KEY = 'imgchestToken';
  static PRIVACY_STORAGE_KEY = 'imgchestPrivacy';

  static authHeaders(token) {
    const value = String(token == null ? '' : token).trim();
    if (!value) {
      throw new Error('Missing Image Chest token');
    }
    return { Authorization: 'Bearer ' + value };
  }

  static call(method, path, token, body, timeoutMs) {
    let headers;
    try {
      headers = ImgChest.authHeaders(token);
    } catch (e) {
      return Promise.reject(e);
    }
    return CorsProxy.request(
      method,
      API_BASE + path,
      body,
      headers,
      timeoutMs ? { timeoutMs: timeoutMs } : undefined
    ).then(response => response.json().catch(() => null).then(payload => {
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new Error('Invalid or expired Image Chest token');
        }
        if (response.status === 429) {
          throw new Error('Image Chest rate limit reached, try again in a minute');
        }
        const message = payload && (payload.message || payload.error);
        throw new Error(message || ('Image Chest request failed: HTTP ' + response.status));
      }
      return payload;
    }));
  }

  // Creating a post requires at least one image (images[] is mandatory on
  // POST /v1/post), so the first batch is sent together with the metadata.
  static createPost(token, title, privacy, files) {
    let list;
    try {
      list = ImgChest.validateFiles(files);
    } catch (e) {
      return Promise.reject(e);
    }
    const form = new FormData();
    form.append('title', String(title == null ? '' : title));
    form.append('privacy', PRIVACY_VALUES.includes(privacy) ? privacy : ImgChest.DEFAULT_PRIVACY);
    list.forEach(file => form.append('images[]', file, file.name));
    return ImgChest.call('POST', '/post', token, form, UPLOAD_TIMEOUT_MS).then(payload => {
      const post = payload && payload.data;
      if (!post || !post.id) {
        throw new Error('Image Chest did not return a post id');
      }
      return post;
    });
  }

  // CDN links of the post's images in upload order; with `count`, only the
  // last `count` of them (the ones a batch just added).
  static sortedLinks(post, count) {
    const images = (post && Array.isArray(post.images)) ? post.images.slice() : [];
    const sorted = images.sort((a, b) => (a.position || 0) - (b.position || 0));
    const picked = (count && count > 0) ? sorted.slice(Math.max(0, sorted.length - count)) : sorted;
    return picked.map(image => image && image.link).filter(Boolean);
  }

  static getPost(token, postId) {
    return ImgChest.call('GET', '/post/' + encodeURIComponent(postId), token)
      .then(payload => (payload && payload.data) || null);
  }

  static validateFiles(files) {
    const list = Array.from(files || []);
    if (list.length === 0) {
      throw new Error('No files selected');
    }
    const tooBig = list.find(f => f && f.size > MAX_FILE_BYTES);
    if (tooBig) {
      throw new Error(String(tooBig.name || 'File') + ' is larger than 20 MB');
    }
    return list;
  }

  // Adds one batch (up to 20 files) and returns the images the API reports
  // for that batch, in upload order. The endpoint answers with the whole
  // post, so the batch is the tail of the position-sorted image list.
  static addImages(token, postId, files, timeoutMs) {
    const list = ImgChest.validateFiles(files);
    const form = new FormData();
    list.forEach(file => form.append('images[]', file, file.name));
    return ImgChest.call('POST', '/post/' + encodeURIComponent(postId) + '/add', token, form,
        timeoutMs || UPLOAD_TIMEOUT_MS)
        .then(payload => {
          const images = (payload && payload.data && payload.data.images) || [];
          const sorted = images.slice().sort((a, b) => (a.position || 0) - (b.position || 0));
          return sorted.slice(Math.max(0, sorted.length - list.length));
        });
  }

  // Uploads any number of files, batching to the API limit. Returns the CDN
  // links in the order the files were given. On failure the error carries the
  // links uploaded so far as `error.links` so the caller can keep them.
  static uploadFiles(token, postId, files, options) {
    const opts = options || {};
    let list;
    try {
      list = ImgChest.validateFiles(files);
    } catch (e) {
      return Promise.reject(e);
    }
    const batchSize = Math.max(1, opts.batchSize || MAX_FILES_PER_REQUEST);
    const links = [];
    const nextBatch = (index) => {
      if (index >= list.length) {
        return Promise.resolve(links);
      }
      const batch = list.slice(index, index + batchSize);
      return ImgChest.addImages(token, postId, batch, opts.timeoutMs).then(added => {
        added.forEach(image => {
          if (image && image.link) {
            links.push(image.link);
          }
        });
        if (opts.onProgress) {
          opts.onProgress(links.length, list.length);
        }
        return nextBatch(index + batchSize);
      }).catch(err => {
        if (err && typeof err === 'object') {
          err.links = links;
        }
        throw err;
      });
    };
    return nextBatch(0);
  }
}

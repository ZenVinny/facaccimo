<template>
<!-- eslint-disable vue/no-mutating-props -->
  <div>
    <BaseModal v-if="isImporting" @close="isImporting = false">
      <template #title>Import</template>
      <div v-if="importType === IMPORT_TYPE_REDDIT">
        Paste URL to Reddit Post
        <p class="is-italic">You can include multiple posts by pasting multiple URLs in separate lines</p>
      </div>
      <div v-else-if="importType === IMPORT_TYPE_GDRIVE">
        Paste URL to Google Drive shared image
        <p class="is-italic">You can include multiple images by pasting multiple URLs in separate lines</p>
      </div>
      <div v-else-if="importType === IMPORT_TYPE_IMGUR">
        Paste URL to Imgur album
        <p class="is-italic">You can include multiple albums by pasting multiple URLs in separate lines</p>
      </div>
      <div class="field">
        <div class="control">
          <textarea class="textarea" v-model="importContent"></textarea>
        </div>
      </div>
      <template #footer>
        <button class="btn-cancel" @click="isImporting = false">Cancel</button>
        <button class="btn-primary" @click="finishImport()">Import</button>
      </template>
    </BaseModal>

    <div class="column">
      <div class="card">
        <header class="card-header">
          <p class="card-header-title">
            Chapter
          </p>
          <div class="buttons">
            <button class="btn-danger" @click="discard">Discard</button>
            <button class="btn-success" @click="save">Save</button>
          </div>
        </header>
        <div class="card-content">
          <div class="content">
            <section>
              <div class="field">
                <label class="label">Title</label>
                <div class="control">
                  <input class="input" v-model="chapter.title">
                </div>
              </div>
              <div class="field is-grouped">
                <div class="field" style="flex: 1;">
                  <label class="label">Volume</label>
                  <div class="control">
                    <input class="input" type="number" v-model="chapter.volume" @input="coerceVolume">
                  </div>
                </div>
                <div class="field" style="flex: 1;">
                  <label class="label">Last updated</label>
                  <div class="control">
                    <input class="input" type="datetime-local" v-model="datetimeLocal">
                  </div>
                </div>
              </div>
              <div class="field">
                <label class="label">Group name</label>
                <div class="control">
                  <input class="input" v-model="groupName">
                </div>
              </div>
              <div class="field">
                <label class="checkbox">
                  <input type="checkbox" v-model="isProxy">
                  Proxy
                </label>
              </div>
              <div v-if="isProxy" class="field">
                <label class="label">Chapter URL</label>
                <div class="control">
                  <input class="input" v-model="pages" @input="onProxyUrlChange">
                </div>
                <p class="help">Paste MangaDex/MangaSee/Imgur/MangaKatana URL above and it should be automatically turned into <code>/proxy/api/</code> URL</p>
              </div>
              <div v-else class="field">
                <label class="label">List of image URLs</label>
                <div class="control">
                  <textarea class="textarea" v-model="pages"></textarea>
                </div>
                <div class="has-text-right" style="margin-top: 8px;">
                  <button class="btn-primary" @click="openImport(IMPORT_TYPE_REDDIT)">Reddit Gallery</button>
                  <button class="btn-primary" @click="openImport(IMPORT_TYPE_GDRIVE)">Google Drive</button>
                  <button class="btn-primary" @click="openImport(IMPORT_TYPE_IMGUR)">Imgur Album</button>
                  <button class="btn-primary" :disabled="uploading" @click="openImageUpload">Upload images</button>
                  <input ref="imageInput" type="file" accept="image/*,video/mp4" multiple hidden @change="onImagesPicked">
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
// This page edits the chapter it receives in place (the object is the live
// model), so the prop-mutation rule stays off for the script as it is for the
// template above — every other rule still applies.
/* eslint-disable vue/no-mutating-props */
import Groups from "@/model/Groups";
import Reddit from "@/Reddit";
import GDrive from "@/GDrive";
import Imgur from "@/Imgur";
import PageProxy from "@/model/Proxy";
import BaseModal from "@/components/BaseModal";
import ImgChest from "@/ImgChest";

export default {
  name: 'ChapterEditor',
  components: { BaseModal },
  props: {
    chapter: Object,
    chapterKey: String,
    // Series context used to create the Image Chest post on first upload.
    seriesName: String,
    seriesTitle: String,
    postId: String
  },
  data: function () {
    return {
      IMPORT_TYPE_REDDIT: 'reddit',
      IMPORT_TYPE_GDRIVE: 'gdrive',
      IMPORT_TYPE_IMGUR: 'imgur',
      isProxy: false,
      pages: '',
      pagesAtProxyOn: '',
      groupName: '',
      originalGroupName: '',
      datetimeLocal: '',
      originalDatetimeLocal: '',
      savedFingerprint: '',
      isImporting: false,
      importType: null,
      importContent: '',
      uploading: false
    }
  },
  beforeMount() {
    if (!this.chapter) return;
    this.isProxy = Groups.isProxy(this.chapter.groups);
    this.pages = Groups.getPages(this.chapter.groups);
    this.groupName = Groups.getGroupName(this.chapter.groups);
    this.originalGroupName = Groups.getGroupName(this.chapter.groups);
    // Convert to datetime-local format
    const lastUpdated = this.chapter.getLastUpdated();
    const d = (lastUpdated instanceof Date && !isNaN(lastUpdated.getTime())) ? lastUpdated : new Date();
    const pad = n => String(n).padStart(2, '0');
    this.datetimeLocal = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    this.originalDatetimeLocal = this.datetimeLocal;
    // Fingerprint of the chapter as it stands when the editor opens or after
    // a save; used to show the discard confirmation only when there are
    // unsaved edits.
    this.savedFingerprint = this.computeFingerprint();
  },
  watch: {
    chapter() {
      this.beforeMount();
    },
    isProxy(newVal, oldVal) {
      if (newVal && !oldVal) {
        this.pagesAtProxyOn = this.pages;
        this.onProxyUrlChange();
      }
    }
  },
  methods: {
    coerceVolume() {
      if (this.chapter && this.chapter.volume === null) {
        this.chapter.volume = '';
      }
    },
    computeFingerprint() {
      const c = this.chapter;
      let groups = {};
      if (c && c.groups && typeof c.groups === 'object') {
        try { groups = JSON.parse(JSON.stringify(c.groups)); } catch (e) { groups = c.groups; }
      }
      return JSON.stringify({
        title: c ? (c.title || '') : '',
        volume: c ? (c.volume || '') : '',
        last_updated: c ? (c.last_updated || '') : '',
        groups,
        pages: this.pages || '',
        groupName: this.groupName || '',
        isProxy: !!this.isProxy,
        datetimeLocal: this.datetimeLocal || ''
      });
    },
    hasUnsavedChanges() {
      return this.computeFingerprint() !== this.savedFingerprint;
    },
    async discard() {
      // Only warn when there are actual unsaved edits; skip the dialog
      // otherwise (no changes, or changes already saved/sent to GitHub).
      if (this.hasUnsavedChanges()) {
        const ok = await this.$confirm({
          title: 'Discard changes?',
          content: 'All unsaved edits to this chapter will be lost.',
          positiveText: 'Discard',
          negativeText: 'Keep editing',
          type: 'warning'
        });
        if (!ok) return;
      }
      this.$emit('discard');
    },
    save() {
      const dateChanged = this.datetimeLocal !== this.originalDatetimeLocal;
      if (dateChanged) {
        const date = new Date(this.datetimeLocal);
        if (isNaN(date.getTime())) {
          this.$message.error('Invalid date');
          return;
        }
        this.chapter.setLastUpdated(date);
      }
      // Copy into a null-proto map and drop dangerous keys to avoid
      // prototype pollution from repo-controlled JSON.
      const groups = Object.create(null);
      if (this.chapter.groups && typeof this.chapter.groups === 'object') {
        for (const k of Object.keys(this.chapter.groups)) {
          if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
          groups[k] = this.chapter.groups[k];
        }
      }
      // '' is a valid group key (chapters created by batch create or imports),
      // so test for the key itself rather than for a truthy name.
      if (this.originalGroupName !== this.groupName &&
          Object.prototype.hasOwnProperty.call(groups, this.originalGroupName)) {
        delete groups[this.originalGroupName];
      }
      if (this.groupName !== this.originalGroupName &&
          Object.prototype.hasOwnProperty.call(groups, this.groupName)) {
        this.$message.error('A group with that name already exists');
        return;
      }
      Object.assign(groups, Groups.getGroups(this.groupName, this.pages, this.isProxy));
      this.chapter.groups = groups;
      // The save was accepted; treat the current state as the baseline so
      // a subsequent discard does not prompt.
      this.savedFingerprint = this.computeFingerprint();
      this.$emit('save', this.chapterKey, this.chapter);
    },
    openImageUpload() {
      if (this.uploading) return;
      if (!window.localStorage.getItem(ImgChest.TOKEN_STORAGE_KEY)) {
        this.$message.error('Set the Image Chest token in Settings first');
        return;
      }
      const input = this.$refs.imageInput;
      if (input) {
        input.value = '';
        input.click();
      }
    },
    async onImagesPicked(event) {
      const files = Array.from((event.target && event.target.files) || []);
      if (files.length === 0 || this.uploading) return;
      const token = window.localStorage.getItem(ImgChest.TOKEN_STORAGE_KEY) || '';
      if (!token) {
        this.$message.error('Set the Image Chest token in Settings first');
        return;
      }
      try {
        ImgChest.validateFiles(files);
      } catch (e) {
        this.$message.error(e.message);
        return;
      }
      this.uploading = true;
      this.$emit('loading', 'Uploading images');
      let links = [];
      const progress = (done, total) => this.$emit('loading', 'Uploading images ' + done + '/' + total);
      try {
        let postId = this.postId;
        if (!postId) {
          // A new post must carry its first images: the API rejects an empty one.
          const privacy = window.localStorage.getItem(ImgChest.PRIVACY_STORAGE_KEY) || ImgChest.DEFAULT_PRIVACY;
          const firstBatch = files.slice(0, ImgChest.MAX_FILES_PER_REQUEST);
          const post = await ImgChest.createPost(token,
              this.seriesTitle || this.seriesName || 'Series', privacy, firstBatch);
          postId = post.id;
          this.$emit('imgchest-post', postId);
          links = ImgChest.sortedLinks(post, firstBatch.length);
          const rest = files.slice(firstBatch.length);
          if (rest.length > 0) {
            links = links.concat(await ImgChest.uploadFiles(token, postId, rest, { onProgress: progress }));
          }
        } else {
          links = await ImgChest.uploadFiles(token, postId, files, { onProgress: progress });
        }
        if (links.length > 0) {
          this.appendPages(links.join('\n'));
        }
        this.$message.success('Uploaded ' + links.length + ' image' + (links.length === 1 ? '' : 's'));
      } catch (err) {
        const partial = links.concat(err && err.links ? err.links : []);
        if (partial.length > 0) {
          this.appendPages(partial.join('\n'));
        }
        this.$message.error('Image upload failed: ' + (err && err.message ? err.message : 'unknown error'));
      } finally {
        this.uploading = false;
        this.$emit('loaded');
      }
    },
    openImport(type) {
      this.importType = type;
      this.importContent = '';
      this.isImporting = true;
    },
    appendPages(text) {
      if (text) {
        this.pages += (this.pages.length === 0 ? '' : '\n') + text;
      }
    },
    finishImport() {
      const parsers = {
        [this.IMPORT_TYPE_REDDIT]: 'parseReddit',
        [this.IMPORT_TYPE_GDRIVE]: 'parseGDrive',
        [this.IMPORT_TYPE_IMGUR]: 'parseImgur'
      };
      const parser = parsers[this.importType];
      if (parser) {
        this[parser](this.importContent);
      }
    },
    parseGDrive(urls) {
      if (GDrive.isGDriveUrl(urls)) {
        this.isImporting = false;
        try {
          this.appendPages(GDrive.getImgArray(urls).join('\n'));
        } catch (error) {
          this.$message.error(error && error.message ? error.message : 'Failed to read Google Drive URLs!');
        }
      } else {
        this.$message.error('URLs are not a valid Google Drive URLs!');
      }
    },
    parseReddit(urls) {
      if (Reddit.isRedditUrl(urls)) {
        this.isImporting = false;
        this.$emit('loading', 'Getting data from Reddit');
        Reddit.getImgArray(urls).then(result => {
          this.appendPages(result.urls.join('\n'));
          this.$emit('loaded');
          if (result.urls.length === 0) {
            this.$message.error('No images found in the pasted Reddit post(s).');
          } else if (result.failures.length > 0) {
            this.$message.warning(result.failures.length + ' of ' + result.attempted +
                ' Reddit post(s) could not be imported: ' + result.failures[0].message);
          }
        })
            .catch(error => {
              this.$emit('loaded');
              this.$message.error('Failed to parse Reddit Galleries! ' + (error && error.message ? error.message : 'Please try again later.'));
            });
      } else {
        this.$message.error('URLs are not a valid Reddit Posts!');
      }
    },
    parseImgur(urls) {
      if (Imgur.isImgurUrl(urls)) {
        this.isImporting = false;
        this.$emit('loading', 'Getting data from Imgur');
        Imgur.getImgArray(urls).then(value => {
          if (!value || value.length === 0) {
            this.$emit('loaded');
            return;
          }
          this.appendPages(value.join('\n'));
          this.$emit('loaded');
        })
            .catch(() => {
              this.$emit('loaded');
              this.$message.error('Failed to get images from Imgur! You can use the imgur proxy instead.');
            });
      } else {
        this.$message.error('URLs are not a valid Imgur albums!');
      }
    },
    onProxyUrlChange() {
      let proxy = PageProxy.getProxyByUrl(this.pages);
      if (proxy) {
        this.pages = proxy.getProxyUrl(this.pages);
      }
    }
  }
}
</script>

<style scoped>
  .is-italic {
    font-style: italic;
    color: var(--ink-3);
    font-size: 12.5px;
  }
  code {
    background: #0e1013;
    color: var(--ink);
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 12px;
  }
</style>

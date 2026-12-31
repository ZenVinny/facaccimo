<template>
<!-- eslint-disable vue/no-mutating-props -->
  <div>
    <!-- MangaBaka modal -->
    <BaseModal v-if="isSearching" @close="isSearching = false">
      <template #title>MangaBaka · {{ mbQuery }}<span v-if="mbTotal" class="mb-total"> ({{ mbTotal }} total)</span></template>
      <p v-if="mbLoading" class="mb-muted">Loading…</p>
      <template v-else>
        <p v-if="mbResults.length === 0" class="mb-muted">No matches found.</p>
        <button v-for="result in mbResults" :key="result.id" class="mb-item"
                @click="pickMangaBaka(result)">
          <span class="mb-title">{{ result.title }}</span>
          <span class="mb-meta">{{ [result.type, result.year, result.status].filter(Boolean).join(' · ') }}</span>
        </button>
      </template>
      <template #footer>
        <button class="btn-cancel" @click="isSearching = false">Cancel</button>
      </template>
    </BaseModal>

    <!-- MangaDex modal -->
    <BaseModal v-if="isCoverSearching" @close="closeCoverSearch">
      <template #title>MangaDex {{ mdMode === 'chapters' ? 'chapters' : 'covers' }} · {{ mdQuery }}</template>
      <p v-if="mdLoading" class="mb-muted">Loading…</p>
      <template v-else>
        <p v-if="mdResults.length === 0" class="mb-muted">No matches found.</p>
        <button v-for="result in mdResults" :key="result.id" class="mb-item"
                @click="pickMangaDexCover(result)" :disabled="mdMode === 'cover' && !result.coverUrl">
          <span v-if="mdMode === 'cover' && result.coverUrl && mdCoverUrls[result.id]" class="md-thumb-wrap">
            <img :src="mdCoverUrls[result.id]" alt="" class="md-thumb">
          </span>
          <span v-else-if="mdMode === 'cover' && result.coverUrl" class="md-thumb md-thumb-placeholder">…</span>
          <span class="mb-text">
            <span class="mb-title">{{ result.title }}</span>
            <span class="mb-meta">{{ [result.year, result.status].filter(Boolean).join(' · ') }}</span>
          </span>
        </button>
      </template>
      <template #footer>
        <button class="btn-cancel" @click="closeCoverSearch">Cancel</button>
      </template>
    </BaseModal>

    <!-- Import titles modal -->
    <BaseModal v-if="isImportingTitles" @close="closeTitleImport">
      <template #title>Import titles</template>
      <p class="mb-muted">One chapter per line: "Chapter 27: Mash Burnedead and High-Tier Speed Magic". A leading bullet (- or *) is optional; "chapter" may be any case. Blank lines are ignored; lines that do not match are skipped.</p>
      <textarea class="textarea" v-model="titleImportContent" placeholder="Chapter 27: Mash Burnedead and High-Tier Speed Magic"></textarea>
      <template #footer>
        <button class="btn-cancel" @click="closeTitleImport">Cancel</button>
        <button class="btn-primary" @click="applyChapterTitles">Apply</button>
      </template>
    </BaseModal>

    <div>
      <div class="column">
        <div class="card">
          <header class="card-header">
            <p class="card-header-title">
              Overview
            </p>
            <div class="buttons">
              <button class="btn-primary" @click="openMangaBaka">
                Fetch metadata
              </button>
              <button class="btn-danger" @click="$emit('discard')">Discard</button>
              <button class="btn-success" @click="$emit('save', name, series)">Save</button>
            </div>
          </header>
          <div class="card-content">
            <div class="content">
              <section>
                <div class="field">
                  <label class="label">Title</label>
                  <div class="control">
                    <input class="input" v-model="series.title">
                  </div>
                </div>
                <div class="field is-grouped">
                  <div class="field" style="flex: 1;">
                    <label class="label">Artist</label>
                    <div class="control">
                      <input class="input" v-model="series.artist">
                    </div>
                  </div>
                  <div class="field" style="flex: 1;">
                    <label class="label">Author</label>
                    <div class="control">
                      <input class="input" v-model="series.author">
                    </div>
                  </div>
                </div>
                <div class="field">
                  <label class="label">Description</label>
                  <div class="control">
                    <textarea class="textarea" v-model="series.description"></textarea>
                  </div>
                </div>
                <div class="field is-grouped">
                  <div class="field" style="flex: 1;">
                    <label class="label">Cover URL</label>
                    <div class="control">
                      <input class="input" v-model="series.cover">
                    </div>
                  </div>
                  <div class="control" style="align-self: flex-end;">
                    <button class="btn-primary" @click="openMangaDex('cover')">Fetch cover</button>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div>
      <div class="column">
        <div class="card">
          <header class="card-header">
            <p class="card-header-title">
              Chapters
            </p>
          </header>
          <div class="card-content">
            <div class="content">
              <div class="has-text-right" style="margin-bottom: 12px;">
                <button class="btn-primary" @click="openMangaDex('chapters')">Fetch chapters</button>
                <button class="btn-primary" :disabled="checkedRows.length === 0" @click="groupEdit()">Group edit volume</button>
                <button class="btn-danger" :disabled="checkedRows.length === 0" @click="deleteSelected()">Delete selected<span v-if="checkedRows.length"> ({{ checkedRows.length }})</span></button>
                <button class="btn-primary" @click="addNewChapter()">Add new chapter</button>
                <button class="btn-primary" @click="batchCreateChapters()">Batch create</button>
                <button class="btn-primary" @click="openTitleImport()">Import titles</button>
              </div>
            <div class="table-wrap">
              <table class="chapter-table">
              <thead>
                <tr>
                  <th class="select-cell">
                    <input type="checkbox"
                           :checked="allSelected"
                           :indeterminate.prop="someSelected"
                           @change="toggleAll"
                           aria-label="Select all chapters">
                  </th>
                  <th>Chapter number</th>
                  <th>Title</th>
                  <th>Volume</th>
                  <th>Last updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="chapter in sortedChapters" :key="chapter">
                  <td class="select-cell">
                    <input type="checkbox"
                           :checked="isChecked(chapter)"
                           @change="toggleRow(chapter)"
                           :aria-label="'Select chapter ' + chapter">
                  </td>
                  <td>{{ chapter }}</td>
                  <td>{{ chapterAt(chapter)?.title || '' }}</td>
                  <td>{{ chapterAt(chapter)?.volume || '' }}</td>
                  <td>{{ chapterDate(chapter) }}</td>
                  <td>
                    <div class="buttons">
                      <button class="btn-primary" @click="editChapter(chapter)">Edit</button>
                      <button class="btn-danger" @click="confirmDelete(chapter)">Delete</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
              </div>
              <div v-if="sortedChapters.length === 0" class="has-text-centered">No chapters</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
// This page edits the series it receives in place (the object is the live
// model), so the prop-mutation rule stays off for the script as it is for the
// template above — every other rule still applies.
/* eslint-disable vue/no-mutating-props */
import Chapter from "@/model/Chapter";
import Groups from "@/model/Groups";
import MangaBaka from "@/model/MangaBaka";
import MangaDex from "@/model/MangaDex";
import BaseModal from "@/components/BaseModal";
import CorsProxy from "@/CorsProxy";

// Guard against a typo in the batch range locking up the tab.
const MAX_BATCH = 500;
// One "Chapter 27: Some title" line; an optional bullet and any case are allowed.
const TITLE_LINE_REGEX = /^\s*(?:[-*]\s*)?chapter\s+([^\s:]+)\s*:\s*(.+?)\s*$/i;
// Sentinel group set used for freshly created chapters that have no pages yet.
// Frozen because the same instance is shared by every chapter created here.
const EMPTY_GROUPS = Object.freeze({ "": Object.freeze([""]) });

export default {
  name: 'ChapterManager',
  components: { BaseModal },
  props: {
    series: Object,
    name: String
  },
  data: function () {
    return {
      checkedRows: [],
      isSearching: false,
      mbLoading: false,
      mbQuery: '',
      mbResults: [],
      mbTotal: 0,
      isCoverSearching: false,
      mdLoading: false,
      mdQuery: '',
      mdResults: [],
      mdCoverUrls: {},
      mdMode: 'cover',
      isImportingTitles: false,
      titleImportContent: ''
    }
  },
  computed: {
    sortedChapters() {
      const chapters = (this.series && this.series.chapters) ? this.series.chapters : {};
      return Object.keys(chapters).sort(this.compareChapterNames);
    },
    highestChapterNumber() {
      let max = null;
      for (const key of this.sortedChapters) {
        const n = Number(key);
        if (!Number.isNaN(n) && (max === null || n > max)) {
          max = n;
        }
      }
      return max;
    },
    allSelected() {
      return this.sortedChapters.length > 0 && this.checkedRows.length === this.sortedChapters.length;
    },
    someSelected() {
      return this.checkedRows.length > 0 && this.checkedRows.length < this.sortedChapters.length;
    }
  },
  watch: {
    'series.chapters': {
      deep: true,
      handler() {
        const ch = (this.series && this.series.chapters) ? this.series.chapters : {};
        this.checkedRows = (this.checkedRows || []).filter(k => Object.prototype.hasOwnProperty.call(ch, k));
      }
    }
  },
  methods: {
    openMangaBaka() {
      if (this.mbLoading) return;
      const query = this.seriesQuery();
      if (!query) {
        this.$message.warning('Set a title first');
        return;
      }
      this.mbQuery = query;
      this.mbResults = [];
      this.mbTotal = 0;
      this.isSearching = true;
      this.mbLoading = true;
      MangaBaka.search(query)
          .then(({ results, total }) => {
            this.mbResults = results;
            this.mbTotal = total;
          })
          .catch(error => {
            this.$message.error('MangaBaka search failed: ' + error.message);
          })
          .then(() => {
            this.mbLoading = false;
          });
    },
    pickMangaBaka(result) {
      this.mbLoading = true;
      MangaBaka.getSeries(result.id)
          .then(series => {
            const title = MangaBaka.title(series);
            if (title) {
              this.series.title = title;
            }
            const artists = (series.artists || []).join(', ');
            if (artists) {
              this.series.artist = artists;
            }
            const authors = (series.authors || []).join(', ');
            if (authors) {
              this.series.author = authors;
            }
            if (!this.series.description) {
              this.series.description = MangaBaka.applyMeta(series.description, MangaBaka.tags(series), series.status);
            }
            this.isSearching = false;
            this.$message.success('Metadata imported from MangaBaka!');
          })
          .catch(error => {
            this.$message.error('Could not load series: ' + error.message);
          })
          .then(() => {
            this.mbLoading = false;
          });
    },
    openMangaDex(mode) {
      this.mdMode = mode || 'cover';
      this.revokeCoverUrls();
      const query = this.seriesQuery();
      if (!query) {
        this.$message.warning('Set a title first');
        return;
      }
      this.mdQuery = query;
      this.mdResults = [];
      this.isCoverSearching = true;
      this.mdLoading = true;
      MangaDex.search(query)
          .then(results => {
            this.mdResults = results;
            if (this.mdMode === 'cover') {
              results.forEach(result => {
                if (!result.coverUrl) return;
                CorsProxy.get(result.coverUrl, { 'User-Agent': 'facaccimo/1.0 (local tool)' })
                    .then(response => {
                      if (!response.ok) throw new Error('HTTP ' + response.status);
                      return response.blob();
                    })
                    .then(blob => {
                      const url = URL.createObjectURL(blob);
                      if (!this.isCoverSearching) {
                        URL.revokeObjectURL(url);
                        return;
                      }
                      this.mdCoverUrls[result.id] = url;
                    })
                    .catch(() => { /* leave placeholder */ });
              });
            }
          })
          .catch(error => {
            this.$message.error('MangaDex search failed: ' + error.message);
          })
          .then(() => {
            this.mdLoading = false;
          });
    },
    async pickMangaDexCover(result) {
      if (this.mdMode === 'chapters') {
        const ok = await this.$confirm({
          title: 'Fetch chapters',
          content: 'Fetch chapters from ' + result.title + '? Existing chapters will not be overwritten.',
          positiveText: 'Fetch'
        });
        if (!ok) return;
        this.$emit('loading', 'Fetching chapters from MangaDex');
        MangaDex.getChapters(result.id)
            .then(chapters => {
              let added = 0;
              for (const ch of chapters) {
                if (!this.series.chapters[ch.number]) {
                  this.series.chapters[ch.number] = new Chapter(ch.title, ch.volume, ch.lastUpdated, EMPTY_GROUPS);
                  added++;
                }
              }
              this.$emit('loaded');
              this.$message.success(added + ' new chapter(s) added from MangaDex!');
            })
            .catch(error => {
              this.$emit('loaded');
              this.$message.error('Failed to fetch chapters: ' + error.message);
            })
            .finally(() => {
              this.isCoverSearching = false;
            });
        return;
      }
      if (!result.coverUrl) {
        this.$message.warning('No cover available for this result');
        return;
      }
      this.series.cover = result.coverUrl;
      this.revokeCoverUrls();
      this.isCoverSearching = false;
      this.$message.success('Cover URL set from MangaDex!');
    },
    isChecked(key) {
      return this.checkedRows.indexOf(key) !== -1;
    },
    toggleRow(key) {
      const index = this.checkedRows.indexOf(key);
      if (index === -1) {
        this.checkedRows.push(key);
      } else {
        this.checkedRows.splice(index, 1);
      }
    },
    toggleAll(event) {
      this.checkedRows = event.target.checked ? this.sortedChapters.slice() : [];
    },
    async groupEdit() {
      const value = await this.$prompt({
        title: 'Set volume',
        text: 'Volume for ' + this.checkedRows.length + ' selected chapter(s).',
        placeholder: 'e.g. 3',
        positiveText: 'Apply'
      });
      if (value === null) return;
      this.checkedRows.forEach(e => {
        this.series.chapters[e].volume = value;
      });
      this.checkedRows = [];
      this.$message.success('Volume set!');
    },
    deleteChapter(number) {
      delete this.series.chapters[number];
      this.checkedRows = this.checkedRows.filter(key => key !== number);
      this.$message.success('Chapter deleted!')
    },
    async confirmDelete(number) {
      const ok = await this.$confirm({
        title: 'Delete chapter ' + number,
        content: 'This removes the chapter and its links from the series.',
        positiveText: 'Delete',
        type: 'error'
      });
      if (!ok) return;
      this.deleteChapter(number);
    },
    // Batch version of confirmDelete for every chapter ticked in the table.
    async deleteSelected() {
      const keys = this.checkedRows.slice();
      if (keys.length === 0) {
        return;
      }
      const label = keys.length === 1 ? 'chapter' : 'chapters';
      const preview = keys.slice(0, 10).join(', ') + (keys.length > 10 ? ', …' : '');
      const ok = await this.$confirm({
        title: 'Delete ' + keys.length + ' ' + label,
        content: 'Remove ' + label + ' ' + preview + ' and their links from this series? Nothing is written to GitHub until you press Save.',
        positiveText: 'Delete ' + keys.length,
        negativeText: 'Cancel',
        type: 'error'
      });
      if (!ok) {
        return;
      }
      keys.forEach(key => {
        delete this.series.chapters[key];
      });
      this.checkedRows = [];
      this.$message.success(keys.length + ' ' + label + ' deleted. Press Save to keep the change.');
    },
    editChapter(number) {
      let lastVolume = '';
      let lastGroup = '';
      // sortedChapters is descending (compareChapterNames default isAsc=false),
      // so keys[0] is the highest chapter; its volume/group seed new chapters.
      let keys = this.sortedChapters;
      if (keys.length > 0) {
        let lastChapter = this.series.chapters[keys[0]];
        lastVolume = lastChapter ? lastChapter.volume : '';
        lastGroup = lastChapter ? Groups.getGroupName(lastChapter.groups) : '';
      }
      this.$emit('chapter', number, this.series.chapters[number] ?? new Chapter(number, lastVolume, null, Groups.getImagesGroup(lastGroup, '')));
    },
    async addNewChapter() {
      const maxNum = this.highestChapterNumber;
      const key = maxNum === null ? '' : String(maxNum + 1);
      const value = await this.$prompt({
        title: 'New chapter',
        text: 'Chapter number',
        defaultValue: key,
        positiveText: 'Create',
        validate: value => {
            const trimmed = String(value).trim();
            if (trimmed === '') {
              return 'Chapter number cannot be empty';
            }
            if (!/^[A-Za-z0-9._-]+$/.test(trimmed)) {
              return 'Invalid chapter key';
            }
            if (Object.prototype.hasOwnProperty.call(this.series.chapters, trimmed)) {
              return 'Chapter ' + trimmed + ' already exists';
            }
            return null;
          }
      });
      if (value !== null) {
        this.editChapter(value.trim());
      }
    },
    async batchCreateChapters() {
      const highest = Math.max(0, this.highestChapterNumber ?? 0);
      const next = String(highest + 1);

      const values = await this.$promptPair({
        title: 'Batch create chapters',
        text: 'Creates an empty chapter for every whole number in the range. Existing chapters are left untouched.',
        fields: [
          { key: 'from', label: 'From', placeholder: '1', defaultValue: '1' },
          { key: 'to', label: 'To', placeholder: next, defaultValue: next }
        ],
        positiveText: 'Create',
        validate: range => {
          const from = Number(range.from);
          const to = Number(range.to);
          if (!Number.isInteger(from) || from < 1) {
            return 'Start must be a whole number of 1 or more';
          }
          if (!Number.isInteger(to) || to < from) {
            return 'End must be a whole number, at least the start';
          }
          if (to - from + 1 > MAX_BATCH) {
            return 'That is more than ' + MAX_BATCH + ' chapters at once \u2014 use a smaller range';
          }
          return null;
        }
      });
      if (!values) return;

      const from = Number(values.from);
      const to = Number(values.to);
      let added = 0;
      for (let i = from; i <= to; i++) {
        const key = String(i);
        if (!this.series.chapters[key]) {
          this.series.chapters[key] = new Chapter('', '', null, EMPTY_GROUPS);
          added++;
        }
      }
      this.$message.success(added + ' chapter(s) created!');
    },
    // "Import titles" modal helpers: open/close the modal and parse the
    // pasted lines ("Chapter 27: Some title", optional bullet, any case).
    openTitleImport() {
      this.titleImportContent = '';
      this.isImportingTitles = true;
    },
    closeTitleImport() {
      this.isImportingTitles = false;
    },
    parseChapterTitles(text) {
      const titles = Object.create(null);
      let ignored = 0;
      const lines = String(text == null ? '' : text).split(/\r?\n/);
      for (const line of lines) {
        if (line.trim() === '') continue;
        const match = TITLE_LINE_REGEX.exec(line);
        if (!match) {
          ignored++;
          continue;
        }
        const title = match[2].trim();
        if (title === '') {
          ignored++;
          continue;
        }
        titles[match[1]] = title;
      }
      return { titles, ignored };
    },
    applyChapterTitles() {
      const chapters = (this.series && this.series.chapters) ? this.series.chapters : {};
      const parsed = this.parseChapterTitles(this.titleImportContent);
      const titles = parsed.titles;
      let updated = 0;
      const missing = [];
      for (const key of Object.keys(titles)) {
        if (!Object.prototype.hasOwnProperty.call(chapters, key)) {
          missing.push(key);
          continue;
        }
        const chapter = chapters[key];
        if (chapter && chapter.title !== titles[key]) {
          chapter.title = titles[key];
          updated++;
        }
      }
      this.isImportingTitles = false;
      let summary = updated + ' updated, ' + parsed.ignored + ' ignored, ' + missing.length + ' missing';
      if (missing.length > 0) {
        summary += ' (' + missing.join(', ') + ')';
      }
      if (updated > 0) {
        this.$message.success('Import titles: ' + summary);
      } else {
        this.$message.warning('Import titles: ' + summary);
      }
      if (updated > 0) {
        this.$emit('dirty');
      }
    },
    revokeCoverUrls() {
      Object.values(this.mdCoverUrls).forEach(url => URL.revokeObjectURL(url));
      this.mdCoverUrls = {};
    },
    closeCoverSearch() {
      this.revokeCoverUrls();
      this.isCoverSearching = false;
    },
    seriesQuery() {
      return (this.series.title || this.name || '').replace(/\.json$/i, '').trim();
    },
    chapterAt(key) {
      return (this.series && this.series.chapters) ? this.series.chapters[key] : null;
    },
    chapterDate(key) {
      const chapter = this.chapterAt(key);
      const date = chapter && chapter.getLastUpdated ? chapter.getLastUpdated() : null;
      return date ? date.toLocaleDateString() : '';
    },
    compareChapterNames(a, b, isAsc = false) {
      if (a === b) return 0;
      const na = Number(a);
      const nb = Number(b);
      const aNum = !isNaN(na) && String(a).trim() !== '';
      const bNum = !isNaN(nb) && String(b).trim() !== '';
      if (aNum && bNum) {
        return isAsc ? na - nb : nb - na;
      }
      if (aNum) return -1;
      if (bNum) return 1;
      return isAsc ? String(a).localeCompare(String(b)) : String(b).localeCompare(String(a));
    }
  },
  beforeUnmount() {
    this.revokeCoverUrls();
  }
}
</script>


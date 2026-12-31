<template>
  <BaseModal @close="$emit('close')">
    <template #title>Settings</template>

    <div class="field">
      <label class="label" for="settings-pat">GitHub Personal Access Token</label>
      <div class="control">
        <input id="settings-pat" class="input" type="password" autocomplete="off"
               placeholder="Personal Access Token" v-model="patValue">
      </div>
      <p class="help">Needs the repo and user:email scopes.</p>
    </div>

    <div class="field">
      <label class="label" for="settings-email">Commit email</label>
      <div class="control">
        <input id="settings-email" class="input" type="email" autocomplete="off"
               placeholder="user@example.org" v-model="emailValue">
      </div>
    </div>

    <div class="field">
      <label class="label" for="settings-webhook">Discord webhook URL (optional)</label>
      <div class="control">
        <input id="settings-webhook" class="input" type="url" autocomplete="off"
               placeholder="https://discord.com/api/webhooks/..." v-model="discordWebhookValue">
      </div>
      <p class="help">Gets a notification on every save or delete. Leave blank to disable.</p>
    </div>

    <div class="field">
      <label class="label" for="settings-imgchest-token">Image Chest token</label>
      <div class="control">
        <input id="settings-imgchest-token" class="input" type="password" autocomplete="off"
               placeholder="Personal access token" v-model="imgchestToken">
      </div>
      <p class="help">Create one on Image Chest under your profile &rarr; Security.</p>
    </div>

    <div class="field">
      <label class="label">Image Chest post privacy</label>
      <div class="control">
        <DropdownSelect :options="privacyOptions" v-model="privacy"/>
      </div>
    </div>

    <p class="help">Saved in this browser's local storage.</p>

    <template #footer>
      <button class="btn-cancel" @click="$emit('close')">Close</button>
      <button class="btn-primary" @click="save">Save</button>
    </template>
  </BaseModal>
</template>

<script>
import BaseModal from "@/components/BaseModal";
import DropdownSelect from "@/components/DropdownSelect";
import ImgChest from "@/ImgChest";

export default {
  name: 'SettingsModal',
  components: { BaseModal, DropdownSelect },
  props: {
    pat: String,
    email: String,
    discordWebhook: String
  },
  data() {
    return {
      patValue: this.pat || '',
      emailValue: this.email || '',
      discordWebhookValue: this.discordWebhook || '',
      imgchestToken: '',
      privacy: ImgChest.DEFAULT_PRIVACY,
      privacyOptions: [
        { value: 'hidden', label: 'Hidden' },
        { value: 'public', label: 'Public' },
        { value: 'secret', label: 'Secret' }
      ]
    };
  },
  mounted() {
    this.imgchestToken = window.localStorage.getItem(ImgChest.TOKEN_STORAGE_KEY) || '';
    this.privacy = window.localStorage.getItem(ImgChest.PRIVACY_STORAGE_KEY) || ImgChest.DEFAULT_PRIVACY;
  },
  methods: {
    save() {
      this.$emit('save', {
        pat: this.patValue.trim(),
        email: this.emailValue.trim(),
        discordWebhook: this.discordWebhookValue.trim(),
        imgchestToken: this.imgchestToken.trim(),
        imgchestPrivacy: this.privacy
      });
      this.$emit('close');
    }
  }
};
</script>

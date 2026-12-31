<template>
  <div class="dropdown-select" ref="root">
    <button type="button" class="input trigger" aria-haspopup="listbox"
            :aria-expanded="open ? 'true' : 'false'" @click="open = !open">
      <span class="label-text">{{ selectedLabel }}</span>
      <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
    </button>
    <ul v-if="open" class="dropdown-content menu" role="listbox">
      <li v-for="option in options" :key="option.value" class="dropdown-item item" role="option"
          :aria-selected="option.value === modelValue ? 'true' : 'false'"
          @click="choose(option)">
        {{ option.label }}
      </li>
    </ul>
  </div>
</template>

<script>
export default {
  name: 'DropdownSelect',
  props: {
    modelValue: String,
    options: {
      type: Array,
      default: () => []
    }
  },
  emits: ['update:modelValue'],
  data() {
    return { open: false };
  },
  computed: {
    selectedLabel() {
      const found = this.options.find(option => option.value === this.modelValue);
      return found ? found.label : '';
    }
  },
  mounted() {
    // Close on outside click and on Escape (without letting Escape close the
    // surrounding modal at the same time).
    this.onDocClick = event => {
      if (this.open && this.$refs.root && !this.$refs.root.contains(event.target)) {
        this.open = false;
      }
    };
    this.onKeydown = event => {
      if (event.key === 'Escape' && this.open) {
        this.open = false;
        event.stopPropagation();
      }
    };
    document.addEventListener('mousedown', this.onDocClick);
    document.addEventListener('keydown', this.onKeydown);
  },
  beforeUnmount() {
    document.removeEventListener('mousedown', this.onDocClick);
    document.removeEventListener('keydown', this.onKeydown);
  },
  methods: {
    choose(option) {
      this.open = false;
      this.$emit('update:modelValue', option.value);
    }
  }
};
</script>

<style scoped>
  .dropdown-select { position: relative; }
  .trigger {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    text-align: left;
    cursor: pointer;
  }
  .chev {
    width: 16px;
    height: 16px;
    flex: 0 0 auto;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .menu {
    position: absolute;
    z-index: 20;
    left: 0;
    right: 0;
    margin-top: 4px;
    list-style: none;
    max-height: 200px;
    overflow-y: auto;
  }
  .item { cursor: pointer; }
</style>

<template>
  <div class="modal-overlay" role="dialog" aria-modal="true" @click.self="$emit('close')">
    <div class="modal-card">
      <header class="modal-card-head">
        <p class="modal-card-title"><slot name="title"/></p>
      </header>
      <section class="modal-card-body">
        <slot/>
      </section>
      <footer class="modal-card-foot">
        <slot name="footer"/>
      </footer>
    </div>
  </div>
</template>

<script>
// Shared modal shell (overlay, card, header/body/footer slots) plus Escape
// handling. All visual styles come from the global .modal-* rules in theme.css.
export default {
  name: 'BaseModal',
  emits: ['close'],
  mounted() {
    this.onKeydown = event => {
      if (event.key === 'Escape') {
        this.$emit('close');
      }
    };
    window.addEventListener('keydown', this.onKeydown);
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.onKeydown);
  }
};
</script>

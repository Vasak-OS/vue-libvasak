<script setup lang="ts">
/**
 * La línea que explica de qué va el diálogo, y que además lo **describe**.
 *
 * Se registra en el contexto para que el `aria-describedby` del contenido la
 * apunte: sin eso, un lector de pantalla anuncia el título del diálogo pero no
 * lee de qué se trata, aunque esté escrito ahí mismo. Lo hace sola, igual que
 * el título con el `aria-labelledby`, para que cada aplicación no tenga que
 * cablear el `id` a mano (vue-libvasak#126).
 *
 * Va en `text-tx-muted`, que es el token de texto secundario del sistema. La
 * copia de la que salió esto usaba `text-[hsl(var(--muted-foreground))]`, un
 * resto de shadcn: esa variable no existe en ningún tema de VasakOS, así que el
 * color no se aplicaba y el texto quedaba del color heredado.
 */
import { onMounted, onUnmounted } from 'vue';
import { nextDescriptionId, useDialog } from './types';

const dialog = useDialog();
const id = nextDescriptionId();

onMounted(() => dialog.setDescription(id));
// Al desmontarse deja de describirlo: si no, el diálogo siguiente apuntaría a
// un `id` que ya no está en el documento.
onUnmounted(() => dialog.setDescription(null));
</script>

<template>
  <p :id="id" class="text-body-s text-tx-muted">
    <slot />
  </p>
</template>

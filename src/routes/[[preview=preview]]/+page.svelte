<script lang="ts">
  import { SliceZone } from "@prismicio/svelte";
  import { components } from "$lib/slices";
  import FrozenPage from "$lib/frozen-page/FrozenPage.svelte";

  let { data } = $props();
</script>

{#if "frozen" in data && data.frozen}
  <!-- The frozen home page: its own nav, footer and stylesheet are in
       the template, so the root layout renders it bare. -->
  <!-- Keyed on the load result, not the uid: a client-side navigation and a
       Prismic preview refresh (same uid, new data) both remount and re-hydrate
       the frozen markup. -->
  {#key data}
    <FrozenPage
      template={data.template}
      styleCss={data.styleCss}
      imageBoxes={data.imageBoxes}
      slots={data.slots}
      hideNavAtTop={data.uid === "home"}
    />
  {/key}
{:else if "page" in data}
  <SliceZone slices={data.page.data.slices} {components} />
{/if}

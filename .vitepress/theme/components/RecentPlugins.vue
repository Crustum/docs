<template>
  <div class="VPFeatures VPHomeFeatures all-plugins">
    <div class="features-header">
      <div class="features-heading">
        <h2 class="features-title">All plugins</h2>
        <p class="features-subtitle">{{ allPlugins.length }} plugins, search and open docs.</p>
      </div>
      <div class="search-input-wrapper">
        <span class="search-icon">⌕</span>
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Search plugins..."
          class="plugins-search-input"
          aria-label="Search plugins by name"
        />
        <button
          v-if="searchQuery"
          class="search-clear"
          @click="clearSearch"
          aria-label="Clear search"
        >
          ✕
        </button>
      </div>
      <a :href="getPluginsIndexPath()" class="view-all-link">View All Plugins →</a>
    </div>
    <p v-if="isSearching" class="search-meta">
      {{ filteredPlugins.length }} result{{ filteredPlugins.length === 1 ? '' : 's' }} for "{{ searchQuery }}"
    </p>
    <div v-if="loading" class="loading">Loading plugins...</div>
    <div v-else-if="filteredPlugins.length === 0" class="no-plugins">
      <p>No plugins matching "{{ searchQuery }}".</p>
      <button class="search-reset" @click="clearSearch">Clear search</button>
    </div>
    <div v-else class="container">
      <div class="items">
        <div v-for="plugin in filteredPlugins" :key="plugin.slug" class="item">
          <a :href="getPluginPath(plugin.path)" class="VPLink link no-icon VPFeature plugin-card">
            <article class="box">
              <span class="plugin-body">
                <span class="plugin-top">
                  <h2 class="title">{{ shortTitle(plugin.title) }}</h2>
                  <span v-if="plugin.category" class="plugin-pill">{{ plugin.category }}</span>
                </span>
                <p class="details">{{ plugin.description }}</p>
                <span class="plugin-more">Open docs →</span>
              </span>
            </article>
          </a>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useData } from 'vitepress'

const { site } = useData()
const allPlugins = ref([])
const recentPlugins = ref([])
const searchQuery = ref('')
const loading = ref(true)

const shortTitle = (title) => String(title || '').replace(/\s+Plugin$/, '')

onMounted(() => {
  loadPlugins()
})

const loadPlugins = async () => {
  try {
    const base = site.value.base
    const recentPath = `${base}recent-plugins.json`.replace(/\/+/g, '/')
    const allPath = `${base}plugins-metadata.json`.replace(/\/+/g, '/')

    const [recentRes, allRes] = await Promise.all([
      fetch(recentPath),
      fetch(allPath)
    ])

    if (recentRes.ok) {
      recentPlugins.value = await recentRes.json()
    }

    if (allRes.ok) {
      const loaded = await allRes.json()
      allPlugins.value = loaded.sort((a, b) => a.title.localeCompare(b.title))
    } else {
      allPlugins.value = [...recentPlugins.value]
    }

    if (allPlugins.value.length === 0) {
      allPlugins.value = [...recentPlugins.value]
    }
  } catch (error) {
    console.error('Error loading plugins:', error)
    allPlugins.value = []
    recentPlugins.value = []
  } finally {
    loading.value = false
  }
}

// Name matches first, description matches second
const filteredPlugins = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) {
    return recentPlugins.value
  }

  const nameMatches = []
  const descMatches = []

  for (const plugin of allPlugins.value) {
    const title = (plugin.title || '').toLowerCase()
    const description = (plugin.description || '').toLowerCase()
    if (title.includes(q)) {
      nameMatches.push(plugin)
    } else if (description.includes(q)) {
      descMatches.push(plugin)
    }
  }

  const byTitle = (a, b) => a.title.localeCompare(b.title)
  nameMatches.sort(byTitle)
  descMatches.sort(byTitle)

  return [...nameMatches, ...descMatches]
})

const isSearching = computed(() => searchQuery.value.trim().length > 0)

const clearSearch = () => {
  searchQuery.value = ''
}

const getPluginPath = (path) => {
  const base = site.value.base
  return `${base}${path}`.replace(/\/+/g, '/')
}

const getPluginsIndexPath = () => {
  const base = site.value.base
  return `${base}plugins/`.replace(/\/+/g, '/')
}
</script>

<style scoped>
.all-plugins {
  padding: 0 1.75rem;
}

@media (max-width: 640px) {
  .all-plugins {
    padding: 0 1.25rem;
  }
}

.features-header {
  display: flex;
  align-items: flex-end;
  gap: 1rem;
  margin-bottom: 1.1rem;
}

.features-heading {
  min-width: 0;
}

.features-title {
  font-size: 1.45rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--vp-c-text-1);
  margin: 0;
  white-space: nowrap;
}

.features-subtitle {
  margin: 0.25rem 0 0 0;
  font-size: 0.9rem;
  color: var(--vp-c-text-2);
}

.view-all-link {
  color: var(--vp-c-brand-1);
  text-decoration: none;
  font-size: 0.875rem;
  font-weight: 700;
  white-space: nowrap;
  margin-left: auto;
}

.view-all-link:hover {
  text-decoration: underline;
}

.search-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  flex: 0 1 260px;
  min-width: 170px;
  margin-left: auto;
}

.features-header .search-input-wrapper + .view-all-link {
  margin-left: 0;
}

.search-icon {
  position: absolute;
  left: 12px;
  color: var(--vp-c-text-3);
  font-size: 0.9rem;
  pointer-events: none;
}

.plugins-search-input {
  width: 100%;
  padding: 0.55rem 2rem 0.55rem 2.2rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 0.86rem;
  outline: none;
  transition: border-color 0.18s, box-shadow 0.18s, background 0.18s;
}

.plugins-search-input::placeholder {
  color: var(--vp-c-text-3);
}

.plugins-search-input:focus {
  background: var(--vp-c-bg);
  border-color: var(--vp-c-brand-1);
  box-shadow: 0 0 0 3px var(--vp-c-brand-soft);
}

.plugins-search-input::-webkit-search-cancel-button {
  display: none;
}

.search-clear {
  position: absolute;
  right: 8px;
  border: none;
  background: transparent;
  color: var(--vp-c-text-2);
  cursor: pointer;
  font-size: 0.85rem;
  padding: 4px 6px;
  border-radius: 6px;
}

.search-clear:hover {
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg-mute);
}

.search-meta {
  margin: 0 0 1rem 0;
  font-size: 0.82rem;
  font-weight: 500;
  color: var(--vp-c-text-2);
}

.loading,
.no-plugins {
  text-align: center;
  padding: 2rem 1rem;
  color: var(--vp-c-text-2);
}

.search-reset {
  margin-top: 0.75rem;
  padding: 0.5rem 1.1rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: 700;
}

.search-reset:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.plugin-card .box {
  display: block;
}

.plugin-body {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  min-width: 0;
}

.plugin-top {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.plugin-top .title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.plugin-pill {
  flex-shrink: 0;
  margin-left: auto;
  padding: 0.08rem 0.5rem;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
}

.plugin-more {
  margin-top: auto;
  padding-top: 0.3rem;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--vp-c-brand-1);
  opacity: 0;
  transform: translateX(-2px);
  transition: opacity 0.18s ease;
}

.plugin-card:hover .plugin-more {
  opacity: 1;
}

@media (max-width: 768px) {
  .features-header {
    flex-wrap: wrap;
    gap: 0.6rem;
  }

  .search-input-wrapper {
    flex: 1 1 140px;
    order: 3;
  }
}
</style>

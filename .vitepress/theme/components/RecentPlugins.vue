<template>
  <div class="VPFeatures VPHomeFeatures">
    <div class="features-header">
      <h2 class="features-title">Plugins</h2>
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
          <a :href="getPluginPath(plugin.path)" class="VPLink link no-icon VPFeature">
            <article class="box">
              <h2 class="title">{{ plugin.title }}</h2>
              <p class="details">{{ plugin.description }}</p>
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
.features-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 0.75rem;
}

.features-title {
  font-size: 1.5rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--vp-c-text-1);
  margin: 0;
  white-space: nowrap;
}

.view-all-link {
  color: var(--vp-c-brand-1);
  text-decoration: none;
  font-size: 0.875rem;
  font-weight: 600;
  white-space: nowrap;
  margin-left: auto;
  transition: color 0.2s;
}

.view-all-link:hover {
  color: var(--vp-c-brand-2);
}

.search-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  flex: 0 1 240px;
  min-width: 160px;
  margin-left: auto;
}

.features-header .search-input-wrapper + .view-all-link {
  margin-left: 0;
}

.search-icon {
  position: absolute;
  left: 10px;
  color: var(--vp-c-text-3);
  font-size: 0.85rem;
  pointer-events: none;
}

.plugins-search-input {
  width: 100%;
  padding: 0.4rem 1.75rem 0.4rem 1.75rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 0.82rem;
  font-weight: 500;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.plugins-search-input::placeholder {
  color: var(--vp-c-text-3);
  font-weight: 400;
}

.plugins-search-input:focus {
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
  font-size: 0.8rem;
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
  border-radius: 8px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: 600;
}

.search-reset:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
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

<template>
  <div class="plugins-list">
    <div class="plugins-search">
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
      <p v-if="isSearching" class="search-meta">
        {{ filteredPlugins.length }} result{{ filteredPlugins.length === 1 ? '' : 's' }} for "{{ searchQuery }}"
      </p>
    </div>
    <div v-if="loading" class="loading">Loading plugins...</div>
    <div v-else-if="filteredPlugins.length === 0" class="no-plugins">
      <p>No plugins matching "{{ searchQuery }}".</p>
      <button class="search-reset" @click="clearSearch">Clear search</button>
    </div>
    <div v-else>
      <div class="plugins-grid">
        <a
          v-for="plugin in paginatedPlugins"
          :key="plugin.slug"
          :href="getPluginPath(plugin.path)"
          class="plugin-card"
        >
          <div class="plugin-card-head">
            <h2 class="plugin-title">{{ shortTitle(plugin.title) }}</h2>
            <span v-if="plugin.category" class="plugin-pill">{{ plugin.category }}</span>
            <span v-if="plugin.featured" class="plugin-star" title="Featured">★</span>
          </div>
          <p class="plugin-description">{{ plugin.description }}</p>
          <span class="plugin-more">Open docs →</span>
        </a>
      </div>

      <div v-if="totalPages > 1" class="pagination">
        <button
          @click="goToPage(currentPage - 1)"
          :disabled="currentPage === 1"
          class="pagination-btn"
        >
          ← Previous
        </button>
        <span class="pagination-info">
          Page {{ currentPage }} of {{ totalPages }}
        </span>
        <button
          @click="goToPage(currentPage + 1)"
          :disabled="currentPage === totalPages"
          class="pagination-btn"
        >
          Next →
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter, useData } from 'vitepress'

const route = useRoute()
const router = useRouter()
const { site } = useData()

const plugins = ref([])
const loading = ref(true)
const searchQuery = ref('')
const itemsPerPage = ref(12)
const currentPage = ref(1)

// Get page from query parameter
onMounted(() => {
  const pageParam = route.query.page
  if (pageParam) {
    currentPage.value = parseInt(pageParam) || 1
  }
  loadPlugins()
})

watch(searchQuery, () => {
  currentPage.value = 1
})

const loadPlugins = async () => {
  try {
    const base = site.value.base
    const metadataPath = `${base}plugins-metadata.json`.replace(/\/+/g, '/')
    const response = await fetch(metadataPath)

    if (response.ok) {
      const loadedPlugins = await response.json()
      // Sort alphabetically - show ALL plugins with pagination
      plugins.value = loadedPlugins.sort((a, b) => a.title.localeCompare(b.title))
    } else {
      console.warn('Could not load plugins metadata')
      plugins.value = []
    }
  } catch (error) {
    console.error('Error loading plugins:', error)
    plugins.value = []
  } finally {
    loading.value = false
  }
}

// Name matches first, description matches second
const filteredPlugins = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) {
    return plugins.value
  }

  const nameMatches = []
  const descMatches = []

  for (const plugin of plugins.value) {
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

const totalPages = computed(() => {
  return Math.ceil(filteredPlugins.value.length / itemsPerPage.value)
})

const paginatedPlugins = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage.value
  const end = start + itemsPerPage.value
  return filteredPlugins.value.slice(start, end)
})

const goToPage = (page) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
    const url = new URL(window.location)
    if (page === 1) {
      url.searchParams.delete('page')
    } else {
      url.searchParams.set('page', page.toString())
    }
    window.history.pushState({}, '', url)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const getPluginPath = (path) => {
  const base = site.value.base
  return `${base}${path}`.replace(/\/+/g, '/')
}

const shortTitle = (title) => String(title || '').replace(/\s+Plugin$/, '')
</script>

<style scoped>
.plugins-list {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem 1rem;
}

.loading,
.no-plugins {
  text-align: center;
  padding: 3rem 1rem;
  color: var(--vp-c-text-2);
}

.plugins-search {
  margin-bottom: 1.75rem;
}

.search-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  max-width: 320px;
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
  margin: 0.6rem 0 0 0;
  font-size: 0.8rem;
  font-weight: 500;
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

.plugins-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1.25rem;
  margin-bottom: 3rem;
}

.plugin-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  height: 100%;
  overflow: hidden;
  isolation: isolate;
  text-decoration: none;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 16px;
  padding: 1.25rem;
  transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
}

.plugin-card:hover {
  transform: translateY(-4px);
  border-color: var(--vp-c-brand-1);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);
}

.plugin-card::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: linear-gradient(90deg, var(--vp-c-brand-1), var(--vp-c-brand-3));
  opacity: 0;
  transition: opacity 0.25s ease;
}

.plugin-card:hover::after {
  opacity: 1;
}

.plugin-card-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.plugin-pill {
  flex-shrink: 0;
  margin-left: auto;
  padding: 0.1rem 0.55rem;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
}

.plugin-star {
  flex-shrink: 0;
  margin-left: 0.25rem;
  font-size: 0.85rem;
  color: #d97706;
}

.plugin-card-head > .plugin-star:first-child {
  margin-left: auto;
}

.plugin-more {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--vp-c-brand-1);
  opacity: 0;
  transition: opacity 0.18s ease;
}

.plugin-card:hover .plugin-more {
  opacity: 1;
}

.dark .plugin-card:hover {
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
}

.plugins-list .plugin-title {
  margin: 0;
  padding-top: 0;
  border-top: none;
  flex: 1 1 auto;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-family: var(--vp-font-family-base);
  font-size: 1.05rem;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: 0;
  color: var(--vp-c-text-1);
  transition: color 0.25s ease;
}

.plugin-card:hover .plugin-title {
  color: var(--vp-c-brand-1);
}

.plugin-description {
  margin: 0;
  flex: 1;
  font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  font-size: 0.925rem;
  font-weight: 400;
  line-height: 1.65;
  color: var(--vp-c-text-2);
  text-align: justify;
  text-justify: inter-word;
  hyphens: auto;
  -webkit-hyphens: auto;
}

.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 1rem;
  margin-top: 3rem;
  padding: 1rem;
}

.pagination-btn {
  padding: 0.5rem 1rem;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  color: var(--vp-c-text-1);
  cursor: pointer;
  transition: all 0.2s;
  font-size: 0.9rem;
}

.pagination-btn:hover:not(:disabled) {
  background: var(--vp-c-bg);
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.pagination-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.pagination-info {
  color: var(--vp-c-text-2);
  font-size: 0.9rem;
}

@media (max-width: 960px) {
  .plugins-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .plugins-grid {
    grid-template-columns: 1fr;
  }

  .search-input-wrapper {
    max-width: 100%;
  }
}
</style>

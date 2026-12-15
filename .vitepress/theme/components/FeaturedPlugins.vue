<template>
  <div class="featured-plugins">
    <div class="featured-header">
      <div class="featured-heading">
        <h2 class="featured-title">Featured plugins</h2>
        <p class="featured-subtitle">The most useful plugins for new projects.</p>
      </div>
      <a :href="pluginsIndexPath" class="featured-all">Browse all →</a>
    </div>
    <div v-if="loading" class="featured-loading">Loading featured plugins...</div>
    <div v-else class="featured-grid">
      <a
        v-for="plugin in featured"
        :key="plugin.slug"
        :href="pluginPath(plugin.path)"
        class="featured-card"
      >
        <span class="featured-star" aria-hidden="true">★</span>
        <span class="featured-card-body">
          <span class="featured-card-top">
            <span class="featured-name">{{ shortTitle(plugin.title) }}</span>
            <span v-if="plugin.category" class="featured-pill">{{ plugin.category }}</span>
          </span>
          <span class="featured-desc">{{ plugin.description }}</span>
          <span class="featured-more">Open docs →</span>
        </span>
      </a>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useData } from 'vitepress'

const { site } = useData()
const featured = ref([])
const loading = ref(true)
const pluginsIndexPath = ref('/plugins/')

const shortTitle = (title) => String(title || '').replace(/\s+Plugin$/, '')

const pluginPath = (path) => {
  const base = site.value.base
  return `${base}${path}`.replace(/\/+/g, '/')
}

onMounted(async () => {
  try {
    const base = site.value.base
    pluginsIndexPath.value = `${base}plugins/`.replace(/\/+/g, '/')
    const featuredPath = `${base}featured-plugins.json`.replace(/\/+/g, '/')
    const allPath = `${base}plugins-metadata.json`.replace(/\/+/g, '/')

    const featuredRes = await fetch(featuredPath)
    if (featuredRes.ok) {
      featured.value = await featuredRes.json()
    }

    if (featured.value.length === 0) {
      const allRes = await fetch(allPath)
      if (allRes.ok) {
        const all = await allRes.json()
        featured.value = all.filter((p) => p.featured).slice(0, 6)
      }
    }
  } catch (error) {
    console.error('Error loading featured plugins:', error)
    featured.value = []
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.featured-plugins {
  margin: 0 0 2.5rem 0;
  padding: 1.75rem;
  background: linear-gradient(180deg, #fff7f7 0%, #ffffff 100%);
  border: 1px solid #f3d9db;
  border-radius: 20px;
}

.featured-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.featured-title {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #1f2328;
}

.featured-subtitle {
  margin: 0.3rem 0 0 0;
  font-size: 0.95rem;
  color: #57606a;
}

.featured-all {
  flex-shrink: 0;
  font-size: 0.875rem;
  font-weight: 700;
  color: #b02e34;
  text-decoration: none;
}

.featured-all:hover {
  text-decoration: underline;
}

.featured-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

.featured-card {
  position: relative;
  display: block;
  padding: 1.1rem 1.1rem 1rem 1.1rem;
  background: #ffffff;
  border: 1px solid #e8eaed;
  border-radius: 16px;
  text-decoration: none;
  transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}

.featured-card:hover {
  transform: translateY(-3px);
  border-color: #d33c43;
  box-shadow: 0 12px 28px rgba(211, 60, 67, 0.14);
}

.featured-star {
  position: absolute;
  top: 0.7rem;
  right: 0.85rem;
  font-size: 0.9rem;
  color: #d97706;
}

.featured-card-body {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  min-width: 0;
}

.featured-card-top {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  padding-right: 1.25rem;
}

.featured-name {
  font-size: 1rem;
  font-weight: 750;
  letter-spacing: -0.01em;
  color: #1f2328;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.featured-card:hover .featured-name {
  color: #b02e34;
}

.featured-pill {
  flex-shrink: 0;
  margin-left: auto;
  padding: 0.1rem 0.5rem;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: #57606a;
  background: #f3f4f6;
  border: 1px solid #e2e5e9;
  border-radius: 999px;
}

.featured-desc {
  font-size: 0.88rem;
  line-height: 1.55;
  color: #57606a;
}

.featured-more {
  margin-top: auto;
  padding-top: 0.35rem;
  font-size: 0.82rem;
  font-weight: 700;
  color: #b02e34;
  opacity: 0;
  transition: opacity 0.18s ease;
}

.featured-card:hover .featured-more {
  opacity: 1;
}

.featured-loading {
  padding: 1.5rem;
  text-align: center;
  color: #57606a;
}

@media (max-width: 960px) {
  .featured-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .featured-plugins {
    padding: 1.25rem;
  }

  .featured-grid {
    grid-template-columns: 1fr;
  }

  .featured-header {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>

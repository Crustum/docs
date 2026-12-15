import { readFileSync } from 'fs'
import { join } from 'path'
import { pluginsConfig } from '../plugins-config.js'

function resolveCategory(plugin) {
  return plugin.category || null
}

function resolveFeatured(plugin) {
  return plugin.featured === true
}

/**
 * VitePress plugin to generate plugins metadata from config
 * @param {number} recentCount - Number of recent plugins to include in recent plugins file
 */
export function pluginsPlugin(recentCount = 6) {
  return {
    name: 'plugins-plugin',
    configureServer(server) {
      generatePluginsMetadata(recentCount)
    },
    buildStart() {
      generatePluginsMetadata(recentCount)
    }
  }
}

/**
 * Generate plugins metadata from plugins config
 * @param {number} recentCount - Number of recent plugins to include in recent plugins file (default: 6)
 * @returns {Array} Array of plugin metadata
 */
export function generatePluginsMetadata(recentCount = 6) {
  const fs = require('fs')

  try {
    const plugins = pluginsConfig.map(plugin => ({
      title: plugin.title,
      description: plugin.details,
      slug: plugin.name,
      path: plugin.link,
      name: plugin.name,
      githubUrl: plugin.githubUrl || null,
      category: resolveCategory(plugin),
      isNew: plugin.isNew === true,
      priority: typeof plugin.priority === 'number' ? plugin.priority : 0,
      featured: resolveFeatured(plugin)
    }))

    const trimmedFeatured = plugins.filter(plugin => plugin.featured)

    const recentPlugins = plugins.slice(0, recentCount)

    const sortedPlugins = [...plugins].sort((a, b) => a.title.localeCompare(b.title))

    const metadataPath = join(process.cwd(), '.vitepress', 'plugins-metadata.json')
    const publicMetadataPath = join(process.cwd(), 'docs', 'public', 'plugins-metadata.json')
    const recentMetadataPath = join(process.cwd(), 'docs', 'public', 'recent-plugins.json')
    const featuredMetadataPath = join(process.cwd(), 'docs', 'public', 'featured-plugins.json')

    const publicDir = join(process.cwd(), 'docs', 'public')
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true })
    }

    fs.writeFileSync(metadataPath, JSON.stringify(sortedPlugins, null, 2))
    fs.writeFileSync(publicMetadataPath, JSON.stringify(sortedPlugins, null, 2))
    fs.writeFileSync(recentMetadataPath, JSON.stringify(recentPlugins, null, 2))
    fs.writeFileSync(featuredMetadataPath, JSON.stringify(trimmedFeatured, null, 2))

    return plugins
  } catch (error) {
    console.warn('Error generating plugins metadata:', error.message)
    return []
  }
}

/**
 * Get plugins metadata (cached or generate if not exists)
 * @returns {Array} Array of plugin metadata
 */
export function getPluginsMetadata() {
  try {
    const metadataPath = join(process.cwd(), '.vitepress', 'plugins-metadata.json')
    const fs = require('fs')
    if (fs.existsSync(metadataPath)) {
      return JSON.parse(readFileSync(metadataPath, 'utf-8'))
    }
  } catch (error) {
    console.warn('Could not load plugins metadata:', error.message)
  }
  return generatePluginsMetadata()
}

/**
 * Get plugins config (for use in index.md)
 * @returns {Array} Array of plugin config for features section
 */
export function getPluginsConfig() {
  return pluginsConfig
}


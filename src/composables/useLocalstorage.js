export function setItem(key, value) {
  try {
    const val = JSON.stringify(value)
    localStorage.setItem(key, val)
  } catch (e) {
    console.error(`setItem failed for key: ${key}`, e)
  }
}

export function getItem(key, fallback = null) {
  try {
    const val = localStorage.getItem(key)
    return val ? JSON.parse(val) : fallback
  } catch (e) {
    console.error(`getItem failed for key: ${key}`, e)
    return fallback
  }
}

export function removeItem(key) {
  try {
    localStorage.removeItem(key)
  } catch (e) {
    console.error(`removeItem failed for key: ${key}`, e)
  }
}

export function hasItem(key) {
  return localStorage.getItem(key) !== null
}
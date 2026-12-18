const http = require('http')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const ROOT = __dirname
const DATA_FILE = path.join(ROOT, 'data.json')
const DIST = path.resolve(ROOT, '..', 'frontend', 'dist')
const ENV_FILE = path.join(ROOT, '.env')

if (fs.existsSync(ENV_FILE)) {
  for (const line of fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (match && !Object.prototype.hasOwnProperty.call(process.env, match[1])) {
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
    }
  }
}

const adminEmail = (process.env.ADMIN_EMAIL || 'elietuyishime01@gmail.com').trim().toLowerCase()
const adminPassword = process.env.ADMIN_PASSWORD
if (!adminPassword || adminPassword.length < 8) {
  throw new Error('Set ADMIN_PASSWORD (at least 8 characters) in backend/.env before starting the server.')
}

const managerEmail = (process.env.MANAGER_EMAIL || 'elietuyishime92@gmail.com').trim().toLowerCase()
const managerPassword = process.env.MANAGER_PASSWORD || 'manager@123'
const MAX_VIDEO_SIZE = 2 * 1024 * 1024 * 1024
const MEDIA_DIR = path.join(ROOT, 'media', 'videos')

const defaultData = {
  products: [
    { id: 1, name: 'Coral Reef T-Shirt', description: 'A comfortable everyday tee inspired by colorful coral reefs.', price: 19.99, image: null, color: null, inStock: true, category: 'Apparel' },
    { id: 2, name: 'Blue Wave Mug', description: 'A sturdy ceramic mug for your favorite hot or cold drink.', price: 12.5, image: null, color: null, inStock: true, category: 'Drinkware' },
    { id: 3, name: 'Ocean Breeze Hoodie', description: 'A soft, cozy layer for cool mornings and relaxed weekends.', price: 59, image: null, color: null, inStock: true, category: 'Apparel' },
    { id: 4, name: 'Sea Shell Necklace', description: 'A simple coastal-inspired accessory for everyday wear.', price: 24.99, image: null, color: null, inStock: false, category: 'Accessories' },
    { id: 5, name: 'Lagoon Jeans', description: 'A versatile denim staple with a comfortable everyday fit.', price: 45, image: null, color: null, inStock: true, category: 'Apparel' },
    { id: 6, name: 'Driftwood Desk Lamp', description: 'A warm accent light to brighten your reading nook or desk.', price: 34.95, image: null, color: null, inStock: true, category: 'Home' },
  ],
  team: [
    { id: 1, name: 'Amina Uwase', role: 'Founder', bio: 'Sources materials and oversees the everyday collection.', photo: null, visible: true },
    { id: 2, name: 'Eric Mugabo', role: 'Head of Operations', bio: 'Keeps orders moving and customers connected.', photo: null, visible: true },
    { id: 3, name: 'Clarisse Nyira', role: 'Customer Care', bio: 'Helps with questions, deliveries and returns.', photo: null, visible: true },
  ],
  about: [
    { id: 1, title: 'Our Story', text: 'We are a thoughtfully curated shop for everyday essentials and little things that make life better.' },
    { id: 2, title: 'Our Mission', text: 'We make shopping simple with clear product details and easy navigation.' },
    { id: 3, title: 'Our Values', text: 'Quality, clarity, and a friendly experience from browsing through delivery.' },
    { id: 4, title: 'Get in Touch', text: 'Reach our support team whenever you need a hand.' },
  ],
  footer: [
    { id: 1, title: 'Shop', text: 'Browse the full product collection.' },
    { id: 2, title: 'Support', text: 'Help with orders and delivery.' },
    { id: 3, title: 'Company', text: 'Learn more about our shop.' },
  ],
  logo: null,
  payPhone: '',
  siteName: 'Ocean Stack',
  defaultCurrency: 'USD',
  homePhotos: [],
  videos: [],
  storyTitle: 'Good finds, made simple.',
  storyIntro: 'A thoughtfully curated shop for everyday essentials and little things that make life better.',
}

function defaultProfile(email = '') {
  return {
    displayName: email ? email.split('@')[0] : '',
    phone: '',
    address: '',
    bio: '',
    avatar: null,
    preferences: { emailNotifications: true, orderUpdates: true, marketing: false },
    createdAt: null,
  }
}

function loadData() {
  if (!fs.existsSync(DATA_FILE)) {
    return { ...defaultData, users: [], orders: [], uploads: [], messages: [], adminProfile: defaultProfile(adminEmail) }
  }
  try {
    const saved = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
    return {
      ...defaultData,
      ...saved,
      products: (saved.products || defaultData.products).map((product) => ({
        ...product,
        description: product.description || defaultData.products.find((item) => item.id === product.id)?.description || '',
        color: typeof product.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(product.color) ? product.color : null,
      })),
      team: Array.isArray(saved.team) && saved.team.length <= 12
        ? cleanTeam(saved.team.filter((member) => member && typeof member.name === 'string' && member.name.trim()))
        : defaultData.team,
users: (saved.users || []).map((account) => ({ ...defaultProfile(account.email), ...account, preferences: { ...defaultProfile(account.email).preferences, ...(account.preferences || {}) } })),
      homePhotos: Object.prototype.hasOwnProperty.call(saved, 'homePhotos')
        ? (saved.homePhotos || [])
        : (saved.products || []).filter((product) => product.image).slice(0, 6).map((product) => product.image),
      orders: saved.orders || [],
    uploads: saved.uploads || [],
    videos: saved.videos || [],
    messages: saved.messages || [],
      adminProfile: { ...defaultProfile(adminEmail), ...(saved.adminProfile || {}), preferences: { ...defaultProfile(adminEmail).preferences, ...(saved.adminProfile?.preferences || {}) } },
    }
  } catch (error) {
    throw new Error(`Could not read backend/data.json: ${error.message}`)
  }
}

let data = loadData()
const sessions = new Map()
const adminHash = hashPassword(adminPassword)

function saveData() {
  const temporaryFile = `${DATA_FILE}.tmp`
  fs.writeFileSync(temporaryFile, JSON.stringify(data, null, 2))
  fs.renameSync(temporaryFile, DATA_FILE)
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

function verifyPassword(password, storedHash) {
  const [salt, expected] = (storedHash || '').split(':')
  if (!salt || !expected) return false
  const actual = Buffer.from(hashPassword(password, salt).split(':')[1], 'hex')
  const expectedBuffer = Buffer.from(expected, 'hex')
  return actual.length === expectedBuffer.length && crypto.timingSafeEqual(actual, expectedBuffer)
}

function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(JSON.stringify(body))
}

function readBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > maxBytes) {
        reject(Object.assign(new Error('Request body is too large'), { status: 413 }))
        req.destroy()
      }
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'))
      } catch {
        reject(Object.assign(new Error('Request body must be valid JSON'), { status: 400 }))
      }
    })
    req.on('error', reject)
  })
}

function currentUser(req) {
  return sessions.get(currentToken(req)) || null
}

function currentToken(req) {
  const authorization = req.headers.authorization || ''
  return authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
}

function requireUser(req, res, adminOnly = false) {
  const user = currentUser(req)
  if (!user || (adminOnly && !user.isAdmin)) {
    send(res, 401, { error: 'Please sign in with an authorized account.' })
    return null
  }
  return user
}

function canManage(user) {
  return Boolean(user && (user.isAdmin || user.isManager))
}

function requireManager(req, res) {
  const user = requireUser(req, res)
  if (!user) return null
  if (!canManage(user)) {
    send(res, 403, { error: 'Only managers and admins can do that.' })
    return null
  }
  return user
}

function publicData() {
  const { users, orders, uploads, messages, adminProfile, ...visible } = data
  return visible
}

function storedProfile(user) {
  if (user.isManager) return { ...defaultProfile(user.email), displayName: 'Manager' }
  if (user.isAdmin) return data.adminProfile || defaultProfile(user.email)
  const account = data.users.find((item) => item.email === user.email)
  return account || defaultProfile(user.email)
}

function publicUser(user) {
  const profile = storedProfile(user)
  return {
    email: user.email,
    isAdmin: user.isAdmin === true,
    isManager: user.isManager === true,
    displayName: profile.displayName || user.email.split('@')[0],
    phone: profile.phone || '',
    address: profile.address || '',
    bio: profile.bio || '',
    avatar: profile.avatar || null,
    preferences: { ...defaultProfile(user.email).preferences, ...(profile.preferences || {}) },
    createdAt: profile.createdAt || null,
  }
}

function validAvatar(avatar) {
  return avatar === null || avatar === '' || (
    typeof avatar === 'string' &&
    avatar.length <= 4.2 * 1024 * 1024 &&
    /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/ .test(avatar)
  )
}

function cleanProfile(body) {
  const displayName = String(body.displayName ?? body.name ?? '').trim()
  const phone = String(body.phone || '').trim()
  const address = String(body.address || '').trim()
  const bio = String(body.bio || '').trim()
  if (displayName.length > 80 || phone.length > 30 || address.length > 500 || bio.length > 500) return null
  if (phone && !/^[+0-9()\-\s]+$/.test(phone)) return null
  if (!validAvatar(body.avatar ?? null)) return null
  return {
    displayName,
    phone,
    address,
    bio,
    avatar: body.avatar || null,
    preferences: {
      emailNotifications: body.preferences?.emailNotifications !== false,
      orderUpdates: body.preferences?.orderUpdates !== false,
      marketing: body.preferences?.marketing === true,
    },
  }
}

function unreadCountFor(user) {
  return data.messages.filter((message) => message.to === user.email && !(message.readBy || []).includes(user.email)).length
}

function uploadKind(name, type) {
  const lower = String(name || '').toLowerCase()
  if (String(type || '').startsWith('image/')) return 'image'
  if (String(type || '').startsWith('video/') || /\.(mp4|webm|mov|m4v)$/.test(lower)) return 'video'
  if (lower.endsWith('.log')) return 'log'
  if (String(type || '').startsWith('text/') || /\.(txt|log|json|csv|md)$/.test(lower) || type === 'application/json') return 'text'
  return null
}

function publicUpload(upload, includeContent = false) {
  const { text, dataUrl, ...meta } = upload
  return includeContent ? { ...meta, text: text || null, dataUrl: dataUrl || null } : meta
}

function validProducts(products) {
  return Array.isArray(products) && products.every((product) =>
    product && Number.isFinite(Number(product.id)) &&
    typeof product.name === 'string' && product.name.trim() &&
    Number.isFinite(Number(product.price)) && Number(product.price) >= 0 &&
    typeof product.category === 'string' && product.category.trim().length >= 1 && product.category.trim().length <= 40 && typeof product.inStock === 'boolean' &&
    typeof product.description === 'string' && product.description.length <= 2000 &&
    (product.color === undefined || product.color === null || product.color === '' || /^#[0-9a-fA-F]{6}$/.test(product.color)) &&
    (product.image === null || (
      typeof product.image === 'string' &&
      product.image.length <= 4.2 * 1024 * 1024 &&
      /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(product.image)
    )),
  )
}

function isMediaVideoUrl(value) {
  return typeof value === 'string' && /^\/media\/videos\/[A-Za-z0-9._-]+\.(?:mp4|webm)$/i.test(value)
}

function videoFileForUrl(video) {
  if (!isMediaVideoUrl(video)) return null
  const filePath = path.resolve(MEDIA_DIR, path.basename(video))
  if (!filePath.startsWith(MEDIA_DIR + path.sep)) return null
  return filePath
}

function pruneVideoFiles(oldVideos, newVideos) {
  for (const video of oldVideos || []) {
    if ((newVideos || []).includes(video)) continue
    const filePath = videoFileForUrl(video)
    if (!filePath) continue
    try {
      fs.unlinkSync(filePath)
    } catch {
      // The file may already be gone.
    }
  }
}

function validVideos(videos) {
  return Array.isArray(videos) && videos.length <= 6 && videos.every((video) => {
    if (typeof video !== 'string' || !video) return false
    if (isMediaVideoUrl(video)) return true
    return video.length <= 80 * 1024 * 1024 &&
      /^data:(?:video\/mp4|video\/webm);base64,[A-Za-z0-9+/]+=*$/.test(video)
  })
}

function validLogo(logo) {
  return logo === null || logo === undefined || logo === '' || (
    typeof logo === 'string' &&
    logo.length <= 4.2 * 1024 * 1024 &&
    /^data:image\/(?:jpeg|png|webp|svg\+xml);base64,[A-Za-z0-9+/]+=*$/ .test(logo)
  )
}

function validBlockUrl(url) {
  if (url === undefined || url === null || url === '') return true
  return typeof url === 'string' && url.trim().length <= 500 && /^(https?:\/\/|\/|#|mailto:)/i.test(url.trim())
}

function validTextBlocks(blocks) {
  return Array.isArray(blocks) && blocks.length <= 12 && blocks.every((block) =>
    block &&
    typeof block.title === 'string' && block.title.trim().length >= 1 && block.title.length <= 80 &&
    typeof block.text === 'string' && block.text.length <= 1000 &&
    validBlockUrl(block.url)
  )
}

function cleanTextBlocks(blocks) {
  return blocks.map((block, index) => ({
    id: Number.isFinite(Number(block.id)) ? Number(block.id) : index + 1,
    title: block.title.trim(),
    text: block.text,
    ...(String(block.url || '').trim() ? { url: String(block.url).trim() } : {}),
  }))
}

function validTeamPhoto(photo) {
  return photo === undefined || photo === null || photo === '' || (
    typeof photo === 'string' &&
    photo.length <= 3 * 1024 * 1024 &&
    /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/ .test(photo)
  )
}

function validTeam(team) {
  return Array.isArray(team) && team.length <= 12 && team.every((member) =>
    member &&
    typeof member.name === 'string' && member.name.trim().length >= 1 && member.name.trim().length <= 80 &&
    (member.role === undefined || member.role === null || (typeof member.role === 'string' && member.role.length <= 60)) &&
    (member.bio === undefined || member.bio === null || (typeof member.bio === 'string' && member.bio.length <= 500)) &&
    (member.photo === undefined || member.photo === null || member.photo === '' || validTeamPhoto(member.photo)) &&
    typeof member.visible === 'boolean',
  )
}

function cleanTeam(team) {
  return team.map((member, index) => ({
    id: Number.isFinite(Number(member.id)) ? Number(member.id) : Date.now() + index,
    name: String(member.name || '').trim().slice(0, 80),
    role: String(member.role || '').trim().slice(0, 60),
    bio: String(member.bio || '').trim().slice(0, 500),
    photo: validTeamPhoto(member.photo) ? member.photo || null : null,
    visible: member.visible !== false,
  }))
}

function userSummary(account) {
  const accountOrders = data.orders.filter((order) => order.email === account.email)
  return {
    email: account.email,
    displayName: account.displayName || account.email.split('@')[0],
    phone: account.phone || '',
    address: account.address || '',
    bio: account.bio || '',
    createdAt: account.createdAt || null,
    disabled: account.disabled === true,
    orderCount: accountOrders.length,
    totalSpent: accountOrders.filter((order) => order.status !== 'Cancelled').reduce((sum, order) => sum + Number(order.total || 0), 0),
    messageCount: data.messages.filter((message) => message.from === account.email || message.to === account.email).length,
  }
}

function purgeSessions(email) {
  for (const [token, sessionUser] of sessions) {
    if (sessionUser.email === email && !sessionUser.isAdmin) sessions.delete(token)
  }
}

function sendFile(res, filePath) {
  const resolved = path.resolve(filePath)
  const relative = path.relative(DIST, resolved)
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    res.writeHead(404)
    res.end('Not found')
    return
  }
  fs.readFile(resolved, (error, content) => {
    if (error) {
      res.writeHead(404)
      res.end('Not found')
      return
    }
    const types = {
      '.css': 'text/css',
      '.html': 'text/html',
      '.ico': 'image/x-icon',
      '.jpeg': 'image/jpeg',
      '.jpg': 'image/jpeg',
      '.js': 'text/javascript',
      '.json': 'application/json',
      '.png': 'image/png',
      '.svg': 'image/svg+xml',
      '.webp': 'image/webp',
    }
    res.writeHead(200, {
      'Content-Type': types[path.extname(resolved)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(content)
  })
}

function serveFile(req, res, filePath, cacheable = false) {
  fs.stat(filePath, (error, stat) => {
    if (error || !stat.isFile()) {
      res.writeHead(404)
      res.end('Not found')
      return
    }
    const types = {
      '.mp4': 'video/mp4',
      '.webm': 'video/webm',
      '.css': 'text/css',
      '.html': 'text/html',
      '.ico': 'image/x-icon',
      '.jpeg': 'image/jpeg',
      '.jpg': 'image/jpeg',
      '.js': 'text/javascript',
      '.json': 'application/json',
      '.png': 'image/png',
      '.svg': 'image/svg+xml',
      '.webp': 'image/webp',
    }
    const baseHeaders = {
      'Content-Type': types[path.extname(filePath)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Accept-Ranges': 'bytes',
      ...(cacheable ? { 'Cache-Control': 'public, max-age=31536000, immutable' } : {}),
    }
    const range = req.headers.range
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(String(range))
      if (!match) {
        res.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${stat.size}` })
        res.end()
        return
      }
      let start = match[1] ? Number(match[1]) : 0
      let end = match[2] ? Number(match[2]) : stat.size - 1
      if (match[1] === '' && match[2]) {
        start = Math.max(0, stat.size - Number(match[2]))
        end = stat.size - 1
      }
      if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= stat.size) {
        res.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${stat.size}` })
        res.end()
        return
      }
      end = Math.min(end, stat.size - 1)
      res.writeHead(206, {
        ...baseHeaders,
        'Content-Length': end - start + 1,
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      })
      fs.createReadStream(filePath, { start, end }).pipe(res)
      return
    }
    res.writeHead(200, { ...baseHeaders, 'Content-Length': stat.size })
    fs.createReadStream(filePath).pipe(res)
  })
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost')
    const pathname = url.pathname

    if (req.method === 'POST' && (pathname === '/api/signup' || pathname === '/api/signin')) {
      const body = await readBody(req)
      const email = String(body.email || '').trim().toLowerCase()
      const password = String(body.password || '')
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
        return send(res, 400, { error: 'Enter a valid email and a password of at least 8 characters.' })
      }
      const phone = String(body.phone || '').trim()
      const phoneDigits = phone.replace(/\D/g, '')
      if (pathname === '/api/signup' && email !== adminEmail && (!phone || phone.length > 30 || !/^[+0-9()\-\s]+$/.test(phone) || phoneDigits.length < 7 || phoneDigits.length > 15)) {
        return send(res, 400, { error: 'Please provide a valid phone number when signing up (7 to 15 digits; +, spaces and dashes are allowed).' })
      }

      let user
      const displayName = String(body.name || body.displayName || '').trim().slice(0, 80)
      if (email === adminEmail) {
        if (!verifyPassword(password, adminHash)) return send(res, 401, { error: 'Invalid email or password.' })
        user = { email: adminEmail, isAdmin: true }
      } else if (email === managerEmail && pathname === '/api/signin') {
        if (password !== managerPassword) return send(res, 401, { error: 'Invalid email or password.' })
        user = { email: managerEmail, isAdmin: false, isManager: true }
      } else if (pathname === '/api/signup' && email === managerEmail) {
        return send(res, 409, { error: 'Manager accounts cannot be created here.' })
      } else if (pathname === '/api/signup') {
        if (data.users.some((account) => account.email === email)) {
          return send(res, 409, { error: 'An account with that email already exists.' })
        }
        data.users.push({
          email,
          passwordHash: hashPassword(password),
          ...defaultProfile(email),
          phone,
          displayName: displayName || email.split('@')[0],
          createdAt: new Date().toISOString(),
        })
        saveData()
        user = { email, isAdmin: false }
      } else {
        const account = data.users.find((item) => item.email === email)
        if (!account || !verifyPassword(password, account.passwordHash)) {
          return send(res, 401, { error: 'Invalid email or password.' })
        }
        if (account.disabled) {
          return send(res, 403, { error: 'This account has been disabled. Please contact support.' })
        }
        user = { email, isAdmin: false }
      }

      const token = crypto.randomBytes(32).toString('hex')
      sessions.set(token, user)
      return send(res, pathname.endsWith('signup') ? 201 : 200, { token, user: publicUser(user) })
    }

    if (pathname === '/api/session' && req.method === 'GET') {
      const user = requireUser(req, res)
      if (!user) return
      return send(res, 200, { user: publicUser(user) })
    }

    if (pathname === '/api/profile' && req.method === 'PUT') {
      const user = requireUser(req, res)
      if (!user) return
      const body = await readBody(req, 6 * 1024 * 1024)
      const profile = cleanProfile(body)
      if (!profile) return send(res, 400, { error: 'Please check your profile details (name, phone, address, bio, or photo) and try again.' })
      if (user.isAdmin) {
        data.adminProfile = { ...defaultProfile(user.email), ...(data.adminProfile || {}), ...profile, createdAt: data.adminProfile?.createdAt || new Date().toISOString() }
      } else {
        const account = data.users.find((item) => item.email === user.email)
        if (!account) return send(res, 404, { error: 'Account not found.' })
        Object.assign(account, profile)
        if (!account.createdAt) account.createdAt = new Date().toISOString()
      }
      saveData()
      return send(res, 200, { user: publicUser(user) })
    }

    if (pathname === '/api/change-password' && req.method === 'POST') {
      const user = requireUser(req, res)
      if (!user) return
      if (user.isAdmin) return send(res, 400, { error: 'The store admin password is managed by the server owner and cannot be changed here.' })
      const body = await readBody(req)
      const currentPassword = String(body.currentPassword || '')
      const newPassword = String(body.newPassword || '')
      if (newPassword.length < 8) return send(res, 400, { error: 'Your new password must be at least 8 characters.' })
      const account = data.users.find((item) => item.email === user.email)
      if (!account || !verifyPassword(currentPassword, account.passwordHash)) {
        return send(res, 401, { error: 'Your current password is incorrect.' })
      }
      account.passwordHash = hashPassword(newPassword)
      saveData()
      return send(res, 200, { success: true, user: publicUser(user) })
    }

    if (pathname === '/api/session' && req.method === 'DELETE') {
      const token = currentToken(req)
      if (!token || !sessions.has(token)) return send(res, 401, { error: 'Your session has expired. Please sign in again.' })
      sessions.delete(token)
      return send(res, 200, { success: true })
    }

    if (req.method === 'GET' && pathname === '/api/data') return send(res, 200, publicData())

    if (req.method === 'PUT' && pathname === '/api/data') {
      if (!requireManager(req, res)) return
      const body = await readBody(req, 100 * 1024 * 1024)
      if (body.products?.some((product) => product.color !== undefined && product.color !== null && product.color !== '' && !/^#[0-9a-fA-F]{6}$/.test(product.color))) {
        return send(res, 400, { error: 'Product colors must be hex values like #45c955.' })
      }
      if (!validProducts(body.products) || !validTextBlocks(body.about) || !validTextBlocks(body.footer)) {
        return send(res, 400, { error: 'Please check the product and store details before saving. Every product needs a name, price and category, and every footer/about block needs a title and text.' })
      }
      const videos = body.videos === undefined ? (data.videos || []) : body.videos
      if (!validVideos(videos)) return send(res, 400, { error: 'Videos must be MP4 or WebM files up to 2 GB (or existing data URLs up to 80 MB), with up to 6 videos.' })
      if (body.products.some((product) => product.currency && !['USD', 'RWF'].includes(product.currency))) {
        return send(res, 400, { error: 'Product currency must be USD or RWF.' })
      }
      const payPhone = String(body.payPhone || '').trim()
      if (payPhone.length > 40) return send(res, 400, { error: 'Payment phone number is too long.' })
      if (!validLogo(body.logo)) return send(res, 400, { error: 'The logo must be a JPG, PNG, WebP, or SVG image of 3 MB or smaller.' })
      const siteName = body.siteName === undefined ? (data.siteName || 'Ocean Stack') : String(body.siteName).trim()
      if (siteName.length > 60) return send(res, 400, { error: 'Shop name must be 60 characters or fewer.' })
      const homePhotos = body.homePhotos === undefined ? (data.homePhotos || []) : body.homePhotos
      if (!Array.isArray(homePhotos) || homePhotos.length > 12 || !homePhotos.every((photo) => typeof photo === 'string' && photo && validAvatar(photo))) {
        return send(res, 400, { error: 'Home photos must be JPG, PNG, or WebP images of 3 MB or smaller (up to 12 photos).' })
      }
      const storyTitle = body.storyTitle === undefined ? (data.storyTitle || '') : String(body.storyTitle).trim()
      if (storyTitle.length > 120) return send(res, 400, { error: 'Our Story heading must be 120 characters or fewer.' })
      const storyIntro = body.storyIntro === undefined ? (data.storyIntro || '') : String(body.storyIntro).trim()
      if (storyIntro.length > 1000) return send(res, 400, { error: 'Our Story intro text must be 1000 characters or fewer.' })
      const defaultCurrency = body.defaultCurrency === undefined ? (data.defaultCurrency || 'USD') : String(body.defaultCurrency).trim()
      if (!['USD', 'RWF'].includes(defaultCurrency)) return send(res, 400, { error: 'Default currency must be USD or RWF.' })
      const team = body.team === undefined ? (data.team || defaultData.team) : body.team
      if (!validTeam(team)) return send(res, 400, { error: 'Team members need a name (up to 80 characters) and a visible true/false setting. Photos must be JPG, PNG, or WebP data URLs of 3 MB or smaller (up to 12 team members).' })
      data = {
        ...data,
        products: body.products.map((product) => ({ ...product, color: product.color || null, currency: product.currency || defaultCurrency, name: product.name.trim(), category: product.category.trim() })),
        about: cleanTextBlocks(body.about),
        footer: cleanTextBlocks(body.footer),
        logo: body.logo || null,
        payPhone,
        siteName: siteName || 'Ocean Stack',
        defaultCurrency,
        team: cleanTeam(team),
        homePhotos,
        videos,
        storyTitle,
        storyIntro,
      }
      saveData()
      return send(res, 200, publicData())
    }

    if (req.method === 'PUT' && pathname === '/api/data/home-photos') {
      if (!requireUser(req, res, true)) return
      const body = await readBody(req, 60 * 1024 * 1024)
      const homePhotos = body.homePhotos
      if (!Array.isArray(homePhotos) || homePhotos.length > 12 || !homePhotos.every((photo) => typeof photo === 'string' && photo && validAvatar(photo))) {
        return send(res, 400, { error: 'Home photos must be JPG, PNG, or WebP images of 3 MB or smaller (up to 12 photos).' })
      }
      data = { ...data, homePhotos }
      saveData()
      return send(res, 200, { homePhotos: data.homePhotos })
    }

    if (req.method === 'PUT' && pathname === '/api/data/videos') {
      if (!requireManager(req, res)) return
      const body = await readBody(req, 100 * 1024 * 1024)
      const videos = body.videos
      if (!validVideos(videos)) return send(res, 400, { error: 'Videos must be MP4 or WebM files up to 2 GB (or existing data URLs up to 80 MB), with up to 6 videos.' })
      const previous = data.videos || []
      data = { ...data, videos }
      pruneVideoFiles(previous, videos)
      saveData()
      return send(res, 200, { videos: data.videos })
    }

    if (req.method === 'PUT' && pathname === '/api/data/team') {
      if (!requireManager(req, res)) return
      const body = await readBody(req, 60 * 1024 * 1024)
      const team = body.team
      if (!validTeam(team)) return send(res, 400, { error: 'Team members need a name (up to 80 characters) and a visible true/false setting. Photos must be JPG, PNG, or WebP data URLs of 3 MB or smaller (up to 12 team members).' })
      data = { ...data, team: cleanTeam(team) }
      saveData()
      return send(res, 200, { team: data.team })
    }

    if (pathname === '/api/orders' && req.method === 'POST') {
      const user = requireUser(req, res)
      if (!user) return
      if (!data.payPhone) return send(res, 409, { error: 'The store has not configured its mobile payment number yet.' })
      const body = await readBody(req)
      const name = String(body.customer?.name || '').trim()
      const address = String(body.customer?.address || '').trim()
      if (!name || !address || name.length > 120 || address.length > 500) {
        return send(res, 400, { error: 'Enter a valid name and delivery address.' })
      }
      if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 100) {
        return send(res, 400, { error: 'Your cart is empty or contains too many items.' })
      }
      const quantities = new Map()
      for (const item of body.items) {
        const id = Number(item.id)
        const quantity = Number(item.quantity)
        if (!Number.isInteger(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
          return send(res, 400, { error: 'Your cart contains an invalid quantity.' })
        }
        quantities.set(id, (quantities.get(id) || 0) + quantity)
      }
      const items = []
      const orderCurrencies = new Set()
      for (const [id, quantity] of quantities) {
        const product = data.products.find((item) => item.id === id)
        if (!product || !product.inStock) return send(res, 409, { error: 'A product in your cart is no longer available.' })
        if (quantity > 10) return send(res, 400, { error: 'You can order up to 10 of each product.' })
        const currency = product.currency || data.defaultCurrency || 'USD'
        orderCurrencies.add(currency)
        items.push({ id, name: product.name, price: product.price, quantity, currency })
      }
      const orderCurrency = orderCurrencies.size === 1 ? [...orderCurrencies][0] : (data.defaultCurrency || 'USD')
      const order = {
        id: `SH-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        email: user.email,
        customer: { name, address },
        items,
        total: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
        currency: orderCurrency,
        status: 'Awaiting payment',
        createdAt: new Date().toISOString(),
      }
      data.orders.unshift(order)
      saveData()
      return send(res, 201, { order, payPhone: data.payPhone })
    }

    if (pathname === '/api/orders' && req.method === 'GET') {
      const user = requireUser(req, res)
      if (!user) return
      const visibleOrders = user.isAdmin ? data.orders : data.orders.filter((order) => order.email === user.email)
      return send(res, 200, visibleOrders.map(({ email, ...order }) => user.isAdmin ? { ...order, email } : order))
    }

    const orderMatch = pathname.match(/^\/api\/orders\/([^/]+)$/)
    if (orderMatch && req.method === 'PATCH') {
      const user = requireUser(req, res)
      if (!user) return
      const order = data.orders.find((item) => item.id === decodeURIComponent(orderMatch[1]))
      if (!order || (!user.isAdmin && order.email !== user.email)) return send(res, 404, { error: 'Order not found.' })
      const body = await readBody(req)
      if (body.status === undefined && body.customer === undefined) {
        return send(res, 400, { error: 'Nothing to update.' })
      }

      let nextStatus = null
      if (body.status !== undefined) {
        const requestedStatus = String(body.status)
        if (user.isAdmin) {
          if (!['Awaiting payment', 'Paid', 'Delivered', 'Cancelled'].includes(requestedStatus)) {
            return send(res, 400, { error: 'Invalid order status.' })
          }
          nextStatus = requestedStatus
        } else {
          if (requestedStatus !== 'Cancelled') return send(res, 403, { error: 'You can only cancel your own order.' })
          if (order.status !== 'Awaiting payment') {
            return send(res, 409, { error: 'Only orders awaiting payment can be cancelled. Chat with support to change this order.' })
          }
          nextStatus = 'Cancelled'
        }
      }

      let nextCustomer = null
      if (body.customer !== undefined) {
        if ((nextStatus || order.status) !== 'Awaiting payment') {
          return send(res, 409, { error: 'Delivery details can only be updated while the order is awaiting payment.' })
        }
        const name = String(body.customer?.name || '').trim()
        const address = String(body.customer?.address || '').trim()
        if (!name || !address || name.length > 120 || address.length > 500) {
          return send(res, 400, { error: 'Enter a valid name and delivery address.' })
        }
        nextCustomer = { name, address }
      }

      if (nextStatus) order.status = nextStatus
      if (nextCustomer) order.customer = nextCustomer
      saveData()
      const { email, ...publicOrder } = order
      return send(res, 200, { order: user.isAdmin ? order : publicOrder })
    }

    if (orderMatch && req.method === 'DELETE') {
      const user = requireUser(req, res, true)
      if (!user) return
      const index = data.orders.findIndex((item) => item.id === decodeURIComponent(orderMatch[1]))
      if (index < 0) return send(res, 404, { error: 'Order not found.' })
      data.orders.splice(index, 1)
      saveData()
      return send(res, 200, { success: true })
    }

    if (pathname === '/api/uploads/video' && req.method === 'POST') {
      const user = requireUser(req, res)
      if (!user) return
      if (!canManage(user)) return send(res, 403, { error: 'Only managers and admins can upload videos.' })
      const contentType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()
      if (contentType !== 'video/mp4' && contentType !== 'video/webm') return send(res, 400, { error: 'Choose an MP4 or WebM video.' })
      await fs.promises.mkdir(MEDIA_DIR, { recursive: true })
      const filename = `video-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${contentType === 'video/webm' ? '.webm' : '.mp4'}`
      const temporary = path.join(MEDIA_DIR, `.${filename}.part`)
      const originalName = String(req.headers['x-filename'] || 'video').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 200) || 'video'
      let size = 0
      let exceeded = false
      const stream = fs.createWriteStream(temporary)
      req.on('data', (chunk) => {
        size += chunk.length
        if (size > MAX_VIDEO_SIZE) {
          exceeded = true
          req.destroy()
          stream.destroy()
        }
      })
      req.pipe(stream)
      try {
        await new Promise((resolve, reject) => {
          stream.once('finish', resolve)
          stream.once('error', reject)
          req.once('error', reject)
          req.once('aborted', () => reject(Object.assign(new Error('Upload was cancelled.'), { status: 400 })))
        })
      } catch (cause) {
        await fs.promises.unlink(temporary).catch(() => {})
        if (exceeded) return send(res, 413, { error: 'Video is too large. The maximum is 2 GB.' })
        if (req.destroyed || req.aborted) return
        throw cause
      }
      if (exceeded || size === 0) {
        await fs.promises.unlink(temporary).catch(() => {})
        return send(res, exceeded ? 413 : 400, { error: exceeded ? 'Video is too large. The maximum is 2 GB.' : 'The video file was empty.' })
      }
      const handle = await fs.promises.open(temporary, 'r')
      const header = Buffer.alloc(12)
      await handle.read(header, 0, 12, 0)
      await handle.close()
      const isMp4 = header.toString('latin1', 4, 8) === 'ftyp'
      const isWebm = header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3
      if (!((contentType === 'video/mp4' && isMp4) || (contentType === 'video/webm' && isWebm))) {
        await fs.promises.unlink(temporary).catch(() => {})
        return send(res, 400, { error: 'The file is not a valid MP4 or WebM video.' })
      }
      const finalPath = path.join(MEDIA_DIR, filename)
      await fs.promises.rename(temporary, finalPath)
      const url = `/media/videos/${filename}`
      const upload = {
        id: `up-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
        email: user.email,
        name: originalName,
        kind: 'video',
        type: contentType,
        size,
        lineCount: 0,
        excerpt: '',
        text: null,
        dataUrl: null,
        url,
        createdAt: new Date().toISOString(),
      }
      data.videos = [url, ...(data.videos || [])].slice(0, 6)
      data.uploads.unshift(upload)
      saveData()
      return send(res, 201, { upload: publicUpload(upload, true), videos: data.videos })
    }

    if (pathname === '/api/uploads' && req.method === 'POST') {
      const user = requireUser(req, res)
      if (!user) return
      const body = await readBody(req, 100 * 1024 * 1024)
      const name = String(body.name || 'upload').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 200) || 'upload'
      const type = String(body.type || '').slice(0, 100)
      const kind = uploadKind(name, type)
      if (!kind) return send(res, 400, { error: 'Only log (.log), text (.txt/.json/.csv), image, or video files can be uploaded and displayed in the browser.' })
      if (kind === 'video' && !canManage(user)) return send(res, 403, { error: 'Only managers and admins can upload videos.' })
      if (kind === 'video' && !validVideos([body.dataUrl])) {
        return send(res, 400, { error: 'Video must be an MP4 or WebM file of 80 MB or smaller.' })
      }
      let text = null
      let dataUrl = null
      let size = 0
      let lineCount = 0
      if (kind === 'image') {
        if (!validAvatar(body.dataUrl)) return send(res, 400, { error: 'Image must be a JPG, PNG, or WebP of 3 MB or smaller.' })
        dataUrl = body.dataUrl
        size = Math.round((dataUrl.length * 3) / 4)
      } else if (kind === 'video') {
        dataUrl = body.dataUrl
        size = Math.round((dataUrl.length * 3) / 4)
        if (size > 80 * 1024 * 1024) return send(res, 400, { error: 'Video must be 80 MB or smaller.' })
      } else {
        text = String(body.text || '')
        if (!text.trim()) return send(res, 400, { error: 'The uploaded file is empty.' })
        if (text.length > 1100000) return send(res, 400, { error: 'Log/text files must be 1 MB or smaller so they can be displayed in the browser.' })
        size = Buffer.byteLength(text, 'utf8')
        lineCount = text.split(/\r?\n/).length
      }
      const upload = {
        id: `up-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
        email: user.email,
        name,
        kind,
        type: type || (kind === 'image' ? 'image' : kind === 'log' ? 'text/plain' : 'text/plain'),
        size,
        lineCount,
        excerpt: text ? text.replace(/\s+/g, ' ').trim().slice(0, 300) : '',
        text,
        dataUrl,
        createdAt: new Date().toISOString(),
      }
      if (kind === 'video' && user.isAdmin) {
        data.videos = [dataUrl, ...(data.videos || [])].slice(0, 6)
      }
      data.uploads.unshift(upload)
      saveData()
      return send(res, 201, publicUpload(upload, true))
    }

    if (pathname === '/api/uploads' && req.method === 'GET') {
      const user = requireUser(req, res)
      if (!user) return
      const visible = user.isAdmin ? data.uploads : data.uploads.filter((item) => item.email === user.email)
      return send(res, 200, visible.map((item) => publicUpload(item, false)))
    }

    const uploadMatch = pathname.match(/^\/api\/uploads\/([^/]+)$/)
    if (uploadMatch && req.method === 'GET') {
      const user = requireUser(req, res)
      if (!user) return
      const upload = data.uploads.find((item) => item.id === uploadMatch[1])
      if (!upload || (!user.isAdmin && upload.email !== user.email)) return send(res, 404, { error: 'Upload not found.' })
      return send(res, 200, publicUpload(upload, true))
    }

    if (uploadMatch && req.method === 'DELETE') {
      const user = requireUser(req, res)
      if (!user) return
      const index = data.uploads.findIndex((item) => item.id === uploadMatch[1])
      if (index < 0 || (!user.isAdmin && data.uploads[index].email !== user.email)) return send(res, 404, { error: 'Upload not found.' })
      const [removed] = data.uploads.splice(index, 1)
      if (removed?.kind === 'video' && removed.url) {
        const filePath = videoFileForUrl(removed.url)
        if (filePath) {
          try { fs.unlinkSync(filePath) } catch { /* already gone */ }
        }
      }
      saveData()
      return send(res, 200, { success: true })
    }

    if (pathname === '/api/messages' && req.method === 'GET') {
      const user = requireUser(req, res)
      if (!user) return
      const sorted = [...data.messages].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
      if (user.isAdmin) {
        const byPeer = new Map()
        for (const account of data.users) {
          byPeer.set(account.email, { email: account.email, displayName: account.displayName || account.email.split('@')[0], lastMessage: null, lastText: '', unread: 0, updatedAt: null })
        }
        for (const message of sorted) {
          const peer = message.from === user.email ? message.to : message.from
          if (!byPeer.has(peer)) byPeer.set(peer, { email: peer, displayName: peer.split('@')[0], lastMessage: message.text, lastText: message.text, unread: 0, updatedAt: message.createdAt })
          const entry = byPeer.get(peer)
          entry.lastMessage = message.text
          entry.lastText = message.text
          entry.updatedAt = message.createdAt
          if (message.to === user.email && !(message.readBy || []).includes(user.email)) entry.unread += 1
        }
        const conversations = [...byPeer.values()].sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
        return send(res, 200, { messages: sorted, conversations, unread: unreadCountFor(user) })
      }
      const thread = sorted.filter((message) => message.from === user.email || message.to === user.email)
      return send(res, 200, { messages: thread, conversations: [], unread: unreadCountFor(user) })
    }

    if (pathname === '/api/messages' && req.method === 'POST') {
      const user = requireUser(req, res)
      if (!user) return
      const body = await readBody(req)
      const text = String(body.text || '').trim().slice(0, 2000)
      if (!text) return send(res, 400, { error: 'Write a message before sending.' })
      let recipient = adminEmail
      if (user.isAdmin) {
        recipient = String(body.recipientEmail || '').trim().toLowerCase()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient) || recipient === user.email) {
          return send(res, 400, { error: 'Choose a customer conversation to reply to.' })
        }
        if (!data.users.some((account) => account.email === recipient)) {
          return send(res, 404, { error: 'That customer account was not found.' })
        }
      }
      let replyTo = null
      if (body.replyToId) {
        const original = data.messages.find((item) => item.id === String(body.replyToId))
        const isParticipant = original && (user.isAdmin || original.from === user.email || original.to === user.email)
        if (!isParticipant) return send(res, 404, { error: 'The message you are replying to was not found.' })
        replyTo = { id: original.id, from: original.from, text: original.text }
      }
      const message = {
        id: `msg-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
        from: user.email,
        to: recipient,
        text,
        ...(replyTo ? { replyTo } : {}),
        readBy: [user.email],
        createdAt: new Date().toISOString(),
      }
      data.messages.push(message)
      saveData()
      return send(res, 201, { message, unread: unreadCountFor(user) })
    }

    if (pathname === '/api/messages/read' && req.method === 'POST') {
      const user = requireUser(req, res)
      if (!user) return
      const body = await readBody(req)
      const peer = String(body.peer || '').trim().toLowerCase()
      for (const message of data.messages) {
        const isIncoming = message.to === user.email && (!peer || message.from === peer)
        if (isIncoming && !(message.readBy || []).includes(user.email)) message.readBy = [...(message.readBy || []), user.email]
      }
      saveData()
      return send(res, 200, { success: true, unread: unreadCountFor(user) })
    }

    const messageForwardMatch = pathname.match(/^\/api\/messages\/([^/]+)\/forward$/)
    if (messageForwardMatch && req.method === 'POST') {
      const user = requireUser(req, res)
      if (!user) return
      const original = data.messages.find((item) => item.id === decodeURIComponent(messageForwardMatch[1]))
      if (!original || (!user.isAdmin && original.from !== user.email && original.to !== user.email)) {
        return send(res, 404, { error: 'Message not found.' })
      }
      const recipient = original.from === user.email ? original.to : original.from
      if (!recipient || recipient === user.email) return send(res, 400, { error: 'This message cannot be forwarded.' })
      if (recipient !== adminEmail && !data.users.some((account) => account.email === recipient)) {
        return send(res, 404, { error: 'That customer account was not found.' })
      }
      const message = {
        id: `msg-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
        from: user.email,
        to: recipient,
        text: original.text,
        forwardedFrom: { id: original.id, from: original.from, text: original.text },
        readBy: [user.email],
        createdAt: new Date().toISOString(),
      }
      data.messages.push(message)
      saveData()
      return send(res, 201, { message, unread: unreadCountFor(user) })
    }

    const messageMatch = pathname.match(/^\/api\/messages\/([^/]+)$/)
    if (messageMatch && req.method === 'PATCH') {
      const user = requireUser(req, res)
      if (!user) return
      const message = data.messages.find((item) => item.id === decodeURIComponent(messageMatch[1]))
      if (!message || (!user.isAdmin && message.from !== user.email && message.to !== user.email)) {
        return send(res, 404, { error: 'Message not found.' })
      }
      if (!user.isAdmin && message.from !== user.email) {
        return send(res, 403, { error: 'You can only edit your own messages.' })
      }
      const body = await readBody(req)
      const text = String(body.text || '').trim().slice(0, 2000)
      if (!text) return send(res, 400, { error: 'Write a message before saving.' })
      message.text = text
      message.editedAt = new Date().toISOString()
      saveData()
      return send(res, 200, { message })
    }

    if (messageMatch && req.method === 'DELETE') {
      const user = requireUser(req, res)
      if (!user) return
      const index = data.messages.findIndex((item) => item.id === decodeURIComponent(messageMatch[1]))
      if (index < 0) return send(res, 404, { error: 'Message not found.' })
      const target = data.messages[index]
      if (!user.isAdmin && target.from !== user.email) {
        return send(res, 403, { error: 'You can only delete your own messages.' })
      }
      data.messages.splice(index, 1)
      saveData()
      return send(res, 200, { success: true, unread: unreadCountFor(user) })
    }

    if (pathname === '/api/users' && req.method === 'GET') {
      const user = requireManager(req, res)
      if (!user) return
      return send(res, 200, { users: data.users.map(userSummary) })
    }

    const userMatch = pathname.match(/^\/api\/users\/([^/]+)$/)
    if (userMatch && req.method === 'PATCH') {
      const user = requireManager(req, res)
      if (!user) return
      const account = data.users.find((item) => item.email === decodeURIComponent(userMatch[1]))
      if (!account) return send(res, 404, { error: 'User not found.' })
      const body = await readBody(req)
      if (typeof body.disabled !== 'boolean') return send(res, 400, { error: 'Send { "disabled": true } or { "disabled": false }.' })
      account.disabled = body.disabled
      if (body.disabled) purgeSessions(account.email)
      saveData()
      return send(res, 200, { user: userSummary(account) })
    }

    if (userMatch && req.method === 'DELETE') {
      const user = requireManager(req, res)
      if (!user) return
      const index = data.users.findIndex((item) => item.email === decodeURIComponent(userMatch[1]))
      if (index < 0) return send(res, 404, { error: 'User not found.' })
      const [removed] = data.users.splice(index, 1)
      purgeSessions(removed.email)
      data.orders = data.orders.filter((order) => order.email !== removed.email)
      data.uploads = data.uploads.filter((upload) => upload.email !== removed.email)
      data.messages = data.messages.filter((message) => message.from !== removed.email && message.to !== removed.email)
      saveData()
      return send(res, 200, { success: true })
    }

    if (req.method === 'GET' && pathname.startsWith('/media/videos/')) {
      const name = decodeURIComponent(pathname.slice('/media/videos/'.length))
      if (!/^[A-Za-z0-9._-]+\.(?:mp4|webm)$/i.test(name)) {
        res.writeHead(404)
        return res.end('Not found')
      }
      return serveFile(req, res, path.join(MEDIA_DIR, name), true)
    }

    if (req.method === 'GET') {
      const requestedPath = decodeURIComponent(pathname)
      const filePath = path.resolve(DIST, `.${requestedPath}`)
      const relative = path.relative(DIST, filePath)
      if (relative.startsWith('..') || path.isAbsolute(relative)) {
        res.writeHead(404)
        return res.end('Not found')
      }
      if ((requestedPath === '/' || requestedPath === '/index.html') && fs.existsSync(path.join(DIST, 'index.html'))) {
        return sendFile(res, path.join(DIST, 'index.html'))
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) return sendFile(res, filePath)
      res.writeHead(404)
      return res.end('Not found')
    }

    return send(res, 404, { error: 'Not found.' })
  } catch (error) {
    if (res.headersSent || res.destroyed) return
    const status = Number(error.status) || 500
    if (status >= 500) console.error('Request failed:', error.message)
    return send(res, status, { error: status === 500 ? 'The server could not complete the request.' : error.message })
  }
})

const port = Number(process.env.PORT) || 3001
server.listen(port, () => {
  console.log(`Ocean Stack backend listening on http://localhost:${port}`)
})

const env = require('./config/env')
require('./lib/asyncErrors')

const express = require('express')
const { prisma } = require('./lib/prisma')
const { applySecurity } = require('./middleware/security')
const { requestLogger } = require('./middleware/requestLogger')
const { maintenance } = require('./middleware/maintenance')
const { clearOnWrite } = require('./lib/publicCache')
const { notFoundHandler, errorHandler } = require('./middleware/error')

const modules = ['auth', 'settings', 'catalog', 'vendor', 'orders', 'reviews', 'wishlist', 'addresses', 'notifications', 'subscriptions', 'admin', 'contact']

const app = express()

app.use(requestLogger)
applySecurity(app)
app.use(clearOnWrite)
app.use(maintenance)

app.use('/api', require('./modules/system').router)
for (const name of modules) {
  app.use('/api', require(`./modules/${name}`).router)
}

// Search engines expect the sitemap at the root of the API host too.
app.get('/sitemap.xml', require('./modules/settings').sitemap)

app.use('/api', notFoundHandler)
app.use(errorHandler)

module.exports = { app, prisma, env }

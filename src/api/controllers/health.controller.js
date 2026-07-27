export function getHealth(_request, response) {
  response.json({
    status: 'ok',
    service: 'smart-catalog-api',
    timestamp: new Date().toISOString()
  });
}

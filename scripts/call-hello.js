const url = 'http://127.0.0.1:5001/job-radar-43817/europe-west1/hello'

async function main() {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ data: {} }),
  })

  const body = await response.json()

  if (!response.ok) {
    console.error(body)
    process.exit(1)
  }

  if (body.result?.message !== 'hello from Job Radar') {
    console.error(body)
    process.exit(1)
  }

  console.log(body.result.message)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})

for (const example of document.querySelectorAll("[data-copy-example]")) {
  const code = example.querySelector("code")
  const button = document.createElement("button")
  button.type = "button"
  button.className = "copy-example"
  button.textContent = "Copy example"

  const status = document.createElement("span")
  status.setAttribute("role", "status")

  button.addEventListener("click", () => {
    const field = document.createElement("textarea")
    field.value = code.textContent
    field.className = "copy-source"
    example.append(field)
    field.select()
    try {
      status.textContent = document.execCommand("copy") ? "Copied." : "Select and copy the code."
    } catch {
      status.textContent = "Select and copy the code."
    } finally {
      field.remove()
      button.focus()
    }
  })
  example.prepend(button, status)
}

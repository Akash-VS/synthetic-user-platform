
import ipaddress
import socket
from urllib.parse import urlparse, urldefrag, urlunparse

from playwright.sync_api import sync_playwright


MAX_PAGES = 5
PAGE_TIMEOUT = 20000


def validate_website_url(url: str):
    """Validate URL and reject private or restricted IP addresses."""

    parsed = urlparse(url)

    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise ValueError("Only valid HTTP or HTTPS URLs are allowed.")

    if parsed.username or parsed.password:
        raise ValueError("URLs containing credentials are not allowed.")

    hostname = parsed.hostname

    try:
        addresses = socket.getaddrinfo(hostname, None)

        if not addresses:
            raise ValueError("Website hostname could not be resolved.")

        for address in addresses:
            ip = ipaddress.ip_address(address[4][0])

            if not ip.is_global:
                raise ValueError(
                    "Private or restricted IP addresses are not allowed."
                )

    except socket.gaierror:
        raise ValueError("Website hostname could not be resolved.")


def normalize_url(url: str):
    """Remove fragments and normalize URL."""

    url, _ = urldefrag(url)
    parsed = urlparse(url)

    return urlunparse((
        parsed.scheme.lower(),
        parsed.netloc.lower(),
        parsed.path or "/",
        "",
        parsed.query,
        ""
    ))

def deduplicate_records(items, key_fields):
    """Remove duplicate extracted elements while preserving order."""

    seen = set()
    unique_items = []

    for item in items:
        key = tuple(
            str(item.get(field, "")).strip().lower()
            for field in key_fields
        )

        if key not in seen:
            seen.add(key)
            unique_items.append(item)

    return unique_items

def inspect_website(website_url: str):
    """Inspect a website and discover up to MAX_PAGES pages."""

    validate_website_url(website_url)

    start_url = normalize_url(website_url)

    allowed_host = urlparse(start_url).hostname
    root_domain = allowed_host.removeprefix("www.")

    def is_allowed_host(host):
        """Allow the root domain and its subdomains."""

        return bool(
            host and (
                host == root_domain
                or host.endswith("." + root_domain)
            )
        )

    pages = []
    headings = []
    buttons = []
    links = []
    forms = []
    input_fields = []

    visited = set()
    queue = [start_url]

    page_title = ""

    with sync_playwright() as playwright:

        browser = playwright.chromium.launch(headless=True)

        try:
            page = browser.new_page()

            # Restrict browser requests to the allowed domain.
            def restrict_requests(route):
                request_url = route.request.url
                parsed_request = urlparse(request_url)

                if parsed_request.scheme not in ("http", "https"):
                    route.abort()
                    return

                request_host = parsed_request.hostname

                if is_allowed_host(request_host):
                    route.continue_()
                else:
                    route.abort()

            page.route("**/*", restrict_requests)

            while queue and len(pages) < MAX_PAGES:

                current_url = queue.pop(0)

                if current_url in visited:
                    continue

                visited.add(current_url)

                try:
                    # Open website page.
                    response = page.goto(
                        current_url,
                        wait_until="domcontentloaded",
                        timeout=PAGE_TIMEOUT
                    )

                    if response is None or not response.ok:
                        continue

                    final_url = normalize_url(page.url)
                    final_host = urlparse(final_url).hostname

                    # Prevent redirects outside the allowed domain.
                    if not is_allowed_host(final_host):
                        continue

                    # Skip pages that were already inspected after redirection.
                    if final_url in pages:
                        continue

                    page_title = page.title()

                    pages.append(final_url)

                    # --------------------------------
                    # 1. Extract headings
                    # --------------------------------

                    page_headings = page.locator(
                        "h1, h2, h3"
                    ).all_text_contents()

                    for heading in page_headings:

                        heading = " ".join(heading.split())

                        if heading:
                            headings.append({
                                "page_url": final_url,
                                "page_title": page_title,
                                "text": heading
                            })

                    # --------------------------------
                    # 2. Extract buttons
                    # --------------------------------

                    page_buttons = page.locator(
                        "button, input[type=button], input[type=submit]"
                    ).evaluate_all("""
                        elements => elements.map(el => ({
                            text: (
                                el.innerText ||
                                el.value ||
                                el.getAttribute('aria-label') ||
                                ''
                            ).trim(),
                            type: el.type || 'button'
                        })).filter(el => el.text)
                    """)

                    for button in page_buttons:
                        buttons.append({
                            "page_url": final_url,
                            **button
                        })

                    # --------------------------------
                    # 3. Extract links
                    # --------------------------------

                    page_links = page.locator(
                        "a[href]"
                    ).evaluate_all("""
                        elements => elements.map(el => ({
                            text: (
                                el.innerText ||
                                el.getAttribute('aria-label') ||
                                ''
                            ).trim(),
                            href: el.href
                        }))
                    """)

                    for link in page_links:

                        href = link.get("href", "")
                        text_value = link.get("text", "")

                        if not href:
                            continue

                        parsed_link = urlparse(href)

                        if parsed_link.scheme not in ("http", "https"):
                            continue

                        normalized = normalize_url(href)

                        # Keep links in response.
                        links.append({
                            "page_url": final_url,
                            "text": text_value,
                            "href": normalized
                        })

                        ignored_words = (
                            "logout",
                            "log-out",
                            "signout",
                            "delete",
                            "remove"
                        )

                        # Queue only same-domain links.
                        if (
                            is_allowed_host(parsed_link.hostname)
                            and not any(
                                word in normalized.lower()
                                for word in ignored_words
                            )
                            and normalized not in visited
                            and normalized not in queue
                        ):
                            queue.append(normalized)

                    # --------------------------------
                    # 4. Extract forms
                    # --------------------------------

                    page_forms = page.locator(
                        "form"
                    ).evaluate_all("""
                        elements => elements.map(form => ({
                            action: form.action,
                            method: form.method,
                            fields: Array.from(
                                form.querySelectorAll(
                                    'input, textarea, select'
                                )
                            ).map(el => ({
                                name: el.name,
                                type: el.type || el.tagName.toLowerCase(),
                                placeholder: el.placeholder || ''
                            }))
                        }))
                    """)

                    for form in page_forms:
                        forms.append({
                            "page_url": final_url,
                            **form
                        })

                    # --------------------------------
                    # 5. Extract input fields
                    # --------------------------------

                    page_inputs = page.locator(
                        "input, textarea, select"
                    ).evaluate_all("""
                        elements => elements.map(el => ({
                            name: el.name,
                            type: el.type || el.tagName.toLowerCase(),
                            placeholder: el.placeholder || '',
                            required: el.required
                        }))
                    """)

                    for field in page_inputs:
                        input_fields.append({
                            "page_url": final_url,
                            **field
                        })

                except Exception as error:
                    print(
                        f"Could not inspect {current_url}: {error}"
                    )
                    continue

        finally:
            browser.close()
            
    # Remove repeated website elements.
    headings = deduplicate_records(headings, ("text",))
    buttons = deduplicate_records(buttons, ("text", "type"))
    links = deduplicate_records(links, ("text", "href"))
    forms = deduplicate_records(forms, ("action", "method"))
    input_fields = deduplicate_records(
        input_fields,
        ("name", "type", "placeholder")
    )

    return {
        "website_url": start_url,
        "page_title": page_title,
        "pages": pages,
        "headings": headings,
        "buttons": buttons,
        "links": links,
        "forms": forms,
        "input_fields": input_fields
    }

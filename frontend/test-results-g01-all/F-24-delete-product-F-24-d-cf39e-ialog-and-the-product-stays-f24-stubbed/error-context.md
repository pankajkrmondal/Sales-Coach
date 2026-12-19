# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: F-24-delete-product.spec.js >> F-24: delete a draft product >> a refusal from the server is shown in the dialog and the product stays
- Location: e2e\F-24-delete-product.spec.js:61:3

# Error details

```
Test timeout of 30000ms exceeded.
```

# Page snapshot

```yaml
- generic [ref=e5]:
  - navigation [ref=e6]:
    - generic [ref=e7]:
      - generic [ref=e17]:
        - generic [ref=e18]: AAPNA AI
        - generic [ref=e19]: TrainIQ
      - generic [ref=e20]: All companies
    - generic [ref=e24]:
      - paragraph [ref=e25]: Overview
      - link "Home" [ref=e27] [cursor=pointer]:
        - /url: /admin
    - generic [ref=e32]:
      - paragraph [ref=e33]: Manage
      - generic [ref=e34]:
        - link "Products" [ref=e35] [cursor=pointer]:
          - /url: ""
        - link "Tracks" [ref=e40] [cursor=pointer]:
          - /url: /admin/tracks
        - link "People" [ref=e47] [cursor=pointer]:
          - /url: /admin/people
        - link "Companies" [ref=e54] [cursor=pointer]:
          - /url: /admin/companies
    - generic [ref=e60]:
      - paragraph [ref=e61]: System
      - generic [ref=e62]:
        - link "Settings" [ref=e63] [cursor=pointer]:
          - /url: /admin/settings
        - link "Activity log" [ref=e70] [cursor=pointer]:
          - /url: /admin/activity-log
    - button "Account menu for Test Admin" [ref=e77] [cursor=pointer]:
      - generic [aria-hidden] [ref=e78]: T
      - generic [ref=e79]:
        - generic [ref=e80]: Test Admin
        - generic [ref=e81]: super admin
  - main [ref=e84]:
    - generic [ref=e85]:
      - generic [ref=e86]:
        - generic [ref=e87]:
          - heading "Products" [level=1] [ref=e89]
          - paragraph [ref=e90]: "Each product becomes a course: add it, the AI builds it, you review it and go live, then keep it up to date."
        - link "Add a product" [ref=e91] [cursor=pointer]:
          - /url: /admin/products/new
      - generic [ref=e92]:
        - generic [ref=e93]:
          - generic [ref=e94]: Search
          - searchbox "Search" [ref=e95]
        - table [ref=e97]:
          - rowgroup [ref=e98]:
            - row [ref=e99]:
              - columnheader "Product" [ref=e100]
              - columnheader "Step" [ref=e101]
              - columnheader "Waiting for" [ref=e102]
              - columnheader "Companies" [ref=e103]
              - columnheader "Added" [ref=e104]
              - columnheader "Actions" [ref=e105]
          - rowgroup [ref=e107]:
            - row [ref=e108]:
              - rowheader "Demo demo.com" [ref=e109]:
                - generic [ref=e110]:
                  - link "Demo" [ref=e111] [cursor=pointer]:
                    - /url: /admin/products/11111111-1111-4111-8111-111111111111
                  - generic "https://demo.com" [ref=e112]: demo.com
              - cell "Review 1 of 3 modules approved" [ref=e113]:
                - generic [ref=e114]:
                  - generic [ref=e115]: Review
                  - generic [ref=e117]: 1 of 3 modules approved
              - cell "Your review" [ref=e118]
              - cell "AAPNA (owner)" [ref=e119]
              - cell "4 days ago" [ref=e122]
              - cell [ref=e123]:
                - generic [ref=e124]:
                  - link "Open Demo" [ref=e125] [cursor=pointer]:
                    - /url: /admin/products/11111111-1111-4111-8111-111111111111
                    - text: Open
                  - button "Delete Demo" [ref=e126] [cursor=pointer]: Delete
```
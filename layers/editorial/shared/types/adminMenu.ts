// Stir Tools contract account.admin.menu (admin-menu.schema.json).
export type AdminMenuLink = {
  title: string
  url: string
  description: string
}

export type AdminMenuSection = AdminMenuLink & {
  children: AdminMenuLink[]
}

export type AdminMenuCreateGroup = {
  // The entity type created, the same in every site language.
  id: 'node' | 'block_content' | 'media' | 'taxonomy_term'
  title: string
  links: Pick<AdminMenuLink, 'title' | 'url'>[]
}

export type AdminMenuResponse = {
  sections: AdminMenuSection[]
  // What the editor may create; absent before contract 1.46.0.
  create?: AdminMenuCreateGroup[]
}

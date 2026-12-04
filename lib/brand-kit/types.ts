export type BrandKitSectionId =
  | 'readme'
  | 'overview'
  | 'voice'
  | 'messaging'
  | 'visual'
  | 'guidelines'
  | 'source'

export type BrandKitSection = {
  id: BrandKitSectionId
  title: string
  filename: string
  body: string
  matched: boolean
}

export type BrandKitResult = {
  sourceName: string
  pageCount: number
  sections: BrandKitSection[]
  generatedAt: string
}

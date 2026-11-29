import type { DesignObject, GroupObject } from './designSchema'
import { TRANSFORM_DEFAULTS } from './designSchema'

export type NodeVisitor = (
  node: DesignObject,
  context: { parent: GroupObject | null; depth: number; index: number },
) => void

export type NodeMapper = (
  node: DesignObject,
  context: { parent: GroupObject | null; depth: number; index: number },
) => DesignObject

/** Depth-first visit of every node in a scene graph. */
export function visitNodes(
  nodes: readonly DesignObject[],
  visitor: NodeVisitor,
  parent: GroupObject | null = null,
  depth = 0,
): void {
  nodes.forEach((node, index) => {
    visitor(node, { parent, depth, index })
    if (node.type === 'group') {
      visitNodes(node.children, visitor, node, depth + 1)
    }
  })
}

/** Immutable map over the scene graph; groups keep mapped children. */
export function mapNodes(
  nodes: readonly DesignObject[],
  mapper: NodeMapper,
  parent: GroupObject | null = null,
  depth = 0,
): DesignObject[] {
  return nodes.map((node, index) => {
    if (node.type === 'group') {
      const mappedChildren = mapNodes(node.children, mapper, node, depth + 1)
      const withChildren: GroupObject = { ...node, children: mappedChildren }
      return mapper(withChildren, { parent, depth, index })
    }
    return mapper(node, { parent, depth, index })
  })
}

export function findNode(
  nodes: readonly DesignObject[],
  id: string,
): DesignObject | null {
  for (const node of nodes) {
    if (node.id === id) return node
    if (node.type === 'group') {
      const nested = findNode(node.children, id)
      if (nested) return nested
    }
  }
  return null
}

export function collectNodeIds(nodes: readonly DesignObject[]): string[] {
  const ids: string[] = []
  visitNodes(nodes, (node) => {
    ids.push(node.id)
  })
  return ids
}

/** Leaf nodes only (everything except groups). */
export function flattenLeafNodes(nodes: readonly DesignObject[]): DesignObject[] {
  const leaves: DesignObject[] = []
  visitNodes(nodes, (node) => {
    if (node.type !== 'group') leaves.push(node)
  })
  return leaves
}

/** Visible leaves in document order (skips invisible nodes and their descendants). */
export function flattenVisibleNodes(nodes: readonly DesignObject[]): DesignObject[] {
  const visible: DesignObject[] = []
  const walk = (list: readonly DesignObject[]) => {
    for (const node of list) {
      if (node.visible === false) continue
      if (node.type === 'group') walk(node.children)
      else visible.push(node)
    }
  }
  walk(nodes)
  return visible
}

/** Deep clone with new IDs for the node and every descendant. */
export function cloneNodeWithFreshIds(node: DesignObject): DesignObject {
  if (node.type === 'group') {
    return {
      ...node,
      id: crypto.randomUUID(),
      children: node.children.map((child) => cloneNodeWithFreshIds(child)),
    }
  }
  return { ...node, id: crypto.randomUUID() }
}

export function cloneNodesWithFreshIds(nodes: readonly DesignObject[]): DesignObject[] {
  return nodes.map((node) => cloneNodeWithFreshIds(node))
}

export interface WorldTransform {
  x: number
  y: number
  rotation: number
  scaleX: number
  scaleY: number
  flipX: boolean
  flipY: boolean
}

/**
 * Approximate world transform for nested nodes.
 * Assumes centre-origin parents and additive translation (good enough for DNA/M2).
 * Full matrix math can replace this later without changing call sites.
 */
export function getWorldTransform(
  node: DesignObject,
  ancestors: readonly DesignObject[],
): WorldTransform {
  let x = node.left
  let y = node.top
  let rotation = node.angle ?? TRANSFORM_DEFAULTS.angle
  let scaleX = node.scaleX ?? TRANSFORM_DEFAULTS.scaleX
  let scaleY = node.scaleY ?? TRANSFORM_DEFAULTS.scaleY
  let flipX = node.flipX ?? TRANSFORM_DEFAULTS.flipX
  let flipY = node.flipY ?? TRANSFORM_DEFAULTS.flipY

  for (let index = ancestors.length - 1; index >= 0; index -= 1) {
    const ancestor = ancestors[index]!
    const ancestorScaleX = ancestor.scaleX ?? 1
    const ancestorScaleY = ancestor.scaleY ?? 1
    x = ancestor.left + x * ancestorScaleX
    y = ancestor.top + y * ancestorScaleY
    rotation += ancestor.angle ?? 0
    scaleX *= ancestorScaleX
    scaleY *= ancestorScaleY
    flipX = ancestor.flipX ? !flipX : flipX
    flipY = ancestor.flipY ? !flipY : flipY
  }

  return { x, y, rotation, scaleX, scaleY, flipX, flipY }
}

export function getWorldBounds(
  node: DesignObject,
  ancestors: readonly DesignObject[],
  measureSize: (node: DesignObject) => { width: number; height: number },
): { left: number; top: number; width: number; height: number } {
  if (node.type === 'group') {
    if (node.children.length === 0) {
      const world = getWorldTransform(node, ancestors)
      return { left: world.x - 40, top: world.y - 40, width: 80, height: 80 }
    }
    let minLeft = Number.POSITIVE_INFINITY
    let minTop = Number.POSITIVE_INFINITY
    let maxRight = Number.NEGATIVE_INFINITY
    let maxBottom = Number.NEGATIVE_INFINITY
    const nextAncestors = [...ancestors, node]
    for (const child of node.children) {
      const bounds = getWorldBounds(child, nextAncestors, measureSize)
      minLeft = Math.min(minLeft, bounds.left)
      minTop = Math.min(minTop, bounds.top)
      maxRight = Math.max(maxRight, bounds.left + bounds.width)
      maxBottom = Math.max(maxBottom, bounds.top + bounds.height)
    }
    return {
      left: minLeft,
      top: minTop,
      width: Math.max(1, maxRight - minLeft),
      height: Math.max(1, maxBottom - minTop),
    }
  }

  const world = getWorldTransform(node, ancestors)
  const size = measureSize(node)
  const width = size.width * Math.abs(world.scaleX) / Math.abs(node.scaleX || 1)
  const height = size.height * Math.abs(world.scaleY) / Math.abs(node.scaleY || 1)
  // Text uses align-based origin; shapes use centre.
  if (node.type === 'text') {
    const align = node.textAlign ?? 'left'
    const left =
      align === 'center'
        ? world.x - width / 2
        : align === 'right'
          ? world.x - width
          : world.x
    return { left, top: world.y, width, height }
  }
  return {
    left: world.x - width / 2,
    top: world.y - height / 2,
    width,
    height,
  }
}

export function isGroupNode(node: DesignObject): node is GroupObject {
  return node.type === 'group'
}

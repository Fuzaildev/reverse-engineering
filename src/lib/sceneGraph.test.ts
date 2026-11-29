import { describe, expect, it } from 'vitest'
import { TRANSFORM_DEFAULTS, type DesignObject, type GroupObject } from './designSchema'
import {
  cloneNodeWithFreshIds,
  collectNodeIds,
  findNode,
  flattenLeafNodes,
  flattenVisibleNodes,
  getWorldTransform,
  mapNodes,
  visitNodes,
} from './sceneGraph'

function textNode(id: string, text: string, left = 0, top = 0): DesignObject {
  return {
    id,
    type: 'text',
    left,
    top,
    ...TRANSFORM_DEFAULTS,
    text,
    fontSize: 24,
    fill: '#111',
  }
}

function rectNode(id: string, left = 0, top = 0): DesignObject {
  return {
    id,
    type: 'rect',
    left,
    top,
    ...TRANSFORM_DEFAULTS,
    width: 100,
    height: 40,
    fill: '#c6a15b',
  }
}

function groupNode(id: string, children: DesignObject[], left = 0, top = 0): GroupObject {
  return {
    id,
    type: 'group',
    left,
    top,
    ...TRANSFORM_DEFAULTS,
    children,
  }
}

describe('sceneGraph', () => {
  const nested = [
    rectNode('bg'),
    groupNode('outer', [
      textNode('title', 'Hello', 10, 20),
      groupNode('inner', [rectNode('badge', 5, 5)], 30, 40),
    ], 100, 200),
  ]

  it('visits every node depth-first', () => {
    const seen: string[] = []
    visitNodes(nested, (node, context) => {
      seen.push(`${context.depth}:${node.id}`)
    })
    expect(seen).toEqual(['0:bg', '0:outer', '1:title', '1:inner', '2:badge'])
  })

  it('finds nested nodes by id', () => {
    expect(findNode(nested, 'badge')?.type).toBe('rect')
    expect(findNode(nested, 'missing')).toBeNull()
  })

  it('collects unique ids across nesting', () => {
    expect(collectNodeIds(nested)).toEqual(['bg', 'outer', 'title', 'inner', 'badge'])
  })

  it('flattens leaf nodes and respects visibility', () => {
    expect(flattenLeafNodes(nested).map((node) => node.id)).toEqual(['bg', 'title', 'badge'])
    const hiddenInner = mapNodes(nested, (node) =>
      node.id === 'inner' ? { ...node, visible: false } : node,
    )
    expect(flattenVisibleNodes(hiddenInner).map((node) => node.id)).toEqual(['bg', 'title'])
  })

  it('clones a group with fresh descendant ids', () => {
    const original = groupNode('g1', [textNode('t1', 'A'), rectNode('r1')])
    const cloned = cloneNodeWithFreshIds(original)
    expect(cloned.type).toBe('group')
    if (cloned.type !== 'group') return
    expect(cloned.id).not.toBe(original.id)
    expect(cloned.children[0]!.id).not.toBe('t1')
    expect(cloned.children[1]!.id).not.toBe('r1')
    expect(collectNodeIds([cloned])).toHaveLength(3)
    expect(new Set(collectNodeIds([cloned, original])).size).toBe(6)
  })

  it('maps nested text for find/replace style updates', () => {
    const updated = mapNodes(nested, (node) => {
      if (node.type !== 'text') return node
      return { ...node, text: node.text.replace('Hello', 'Hi') }
    })
    const title = findNode(updated, 'title')
    expect(title?.type === 'text' && title.text).toBe('Hi')
  })

  it('computes nested world transform from ancestors', () => {
    const outer = groupNode('outer', [], 100, 200)
    const child = rectNode('child', 10, 20)
    expect(getWorldTransform(child, [outer])).toEqual({
      x: 110,
      y: 220,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      flipX: false,
      flipY: false,
    })
  })
})

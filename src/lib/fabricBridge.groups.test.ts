/** @vitest-environment happy-dom */
import { describe, expect, it } from 'vitest'
import { TRANSFORM_DEFAULTS, type DesignObject, type GroupObject } from './designSchema'
import { designObjectToFabric, fabricToDesignObject } from './fabricBridge'
import { cloneNodeWithFreshIds, collectNodeIds } from './sceneGraph'

function rect(id: string, left = 20, top = 10): DesignObject {
  return {
    id,
    type: 'rect',
    left,
    top,
    ...TRANSFORM_DEFAULTS,
    width: 80,
    height: 40,
    fill: '#0b6e4f',
  }
}

function circle(id: string): DesignObject {
  return {
    id,
    type: 'circle',
    left: -10,
    top: -20,
    ...TRANSFORM_DEFAULTS,
    radius: 18,
    fill: '#c6a15b',
  }
}

describe('fabricBridge recursive groups', () => {
  it('round-trips a nested group without collapsing to a rectangle', async () => {
    const source: GroupObject = {
      id: 'outer-group',
      type: 'group',
      left: 400,
      top: 300,
      ...TRANSFORM_DEFAULTS,
      children: [
        rect('child-rect'),
        {
          id: 'inner-group',
          type: 'group',
          left: 15,
          top: 25,
          ...TRANSFORM_DEFAULTS,
          children: [circle('child-circle'), rect('nested-rect', 8, 12)],
        },
      ],
    }

    const fabric = await designObjectToFabric(source)
    expect(fabric).not.toBeNull()
    const back = fabricToDesignObject(fabric!)
    expect(back?.type).toBe('group')
    if (!back || back.type !== 'group') {
      throw new Error('expected group round-trip')
    }
    expect(back.children).toHaveLength(2)
    expect(back.children.some((child) => child.type === 'group')).toBe(true)
    expect(collectNodeIds([back]).length).toBeGreaterThanOrEqual(4)
  })

  it('regenerates every descendant id when cloning a group', () => {
    const source: GroupObject = {
      id: 'g',
      type: 'group',
      left: 0,
      top: 0,
      ...TRANSFORM_DEFAULTS,
      children: [rect('r'), circle('c')],
    }
    const cloned = cloneNodeWithFreshIds(source)
    const originalIds = new Set(collectNodeIds([source]))
    for (const id of collectNodeIds([cloned])) {
      expect(originalIds.has(id)).toBe(false)
    }
  })
})

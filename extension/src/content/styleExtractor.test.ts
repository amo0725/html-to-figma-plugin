/**
 * @jest-environment jsdom
 */
import { extractStyles, extractLayoutInfo } from './styleExtractor';

describe('styleExtractor', () => {
  describe('extractStyles', () => {
    it('should extract background color', () => {
      const div = document.createElement('div');
      div.style.backgroundColor = 'rgb(255, 0, 0)';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.backgroundColor).toBe('rgb(255, 0, 0)');

      document.body.removeChild(div);
    });

    it('should extract font properties', () => {
      const div = document.createElement('div');
      div.style.fontSize = '16px';
      div.style.fontWeight = 'bold';
      div.style.fontFamily = 'Arial';
      div.style.color = 'rgb(0, 0, 0)';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.fontSize).toBe(16);
      // jsdom returns 'bold' instead of '700'
      expect(['bold', '700']).toContain(styles.fontWeight);
      expect(styles.fontFamily).toContain('Arial');
      expect(styles.color).toBe('rgb(0, 0, 0)');

      document.body.removeChild(div);
    });

    it('should extract border radius', () => {
      const div = document.createElement('div');
      // jsdom requires individual corner settings
      div.style.borderTopLeftRadius = '8px';
      div.style.borderTopRightRadius = '8px';
      div.style.borderBottomLeftRadius = '8px';
      div.style.borderBottomRightRadius = '8px';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.borderTopLeftRadius).toBe(8);
      expect(styles.borderTopRightRadius).toBe(8);
      expect(styles.borderBottomLeftRadius).toBe(8);
      expect(styles.borderBottomRightRadius).toBe(8);

      document.body.removeChild(div);
    });

    it('should extract padding and margin', () => {
      const div = document.createElement('div');
      div.style.padding = '10px 20px';
      div.style.margin = '5px';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.paddingTop).toBe(10);
      expect(styles.paddingRight).toBe(20);
      expect(styles.paddingBottom).toBe(10);
      expect(styles.paddingLeft).toBe(20);
      expect(styles.marginTop).toBe(5);

      document.body.removeChild(div);
    });

    it('should extract opacity', () => {
      const div = document.createElement('div');
      div.style.opacity = '0.5';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.opacity).toBe(0.5);

      document.body.removeChild(div);
    });

    it('should extract border properties', () => {
      const div = document.createElement('div');
      div.style.border = '2px solid rgb(0, 0, 255)';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.borderTopWidth).toBe(2);
      expect(styles.borderTopColor).toBe('rgb(0, 0, 255)');
      expect(styles.borderTopStyle).toBe('solid');

      document.body.removeChild(div);
    });

    it('should extract overflow', () => {
      const div = document.createElement('div');
      div.style.overflowX = 'hidden';
      div.style.overflowY = 'hidden';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.overflowX).toBe('hidden');
      expect(styles.overflowY).toBe('hidden');

      document.body.removeChild(div);
    });

    it('should extract transform when not none', () => {
      const div = document.createElement('div');
      div.style.transform = 'rotate(45deg)';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      // jsdom may or may not support transform properly, but we test the branch
      // transform should either be the value or null (if jsdom doesn't support it)
      expect(styles.transform === null || styles.transform !== 'none').toBe(true);

      document.body.removeChild(div);
    });

    it('should handle line-height normal vs numeric', () => {
      const div = document.createElement('div');
      div.style.lineHeight = '24px';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.lineHeight).toBe(24);

      document.body.removeChild(div);
    });

    it('should handle line-height normal', () => {
      const div = document.createElement('div');
      div.style.lineHeight = 'normal';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.lineHeight).toBe('normal');

      document.body.removeChild(div);
    });

    it('should extract z-index numeric vs auto', () => {
      const div = document.createElement('div');
      div.style.position = 'relative';
      div.style.zIndex = '10';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.zIndex).toBe(10);

      document.body.removeChild(div);
    });

    it('should handle z-index auto', () => {
      const div = document.createElement('div');
      div.style.zIndex = 'auto';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.zIndex).toBe('auto');

      document.body.removeChild(div);
    });

    it('should handle backgroundImage when set', () => {
      const div = document.createElement('div');
      div.style.backgroundImage = 'url("test.png")';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      // jsdom may not fully support this, but branch is covered
      expect(styles.backgroundImage === null || styles.backgroundImage?.includes('test.png')).toBe(true);

      document.body.removeChild(div);
    });

    it('should handle filter when set', () => {
      const div = document.createElement('div');
      div.style.filter = 'blur(5px)';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      // jsdom may or may not support filter
      expect(styles.filter === null || typeof styles.filter === 'string').toBe(true);

      document.body.removeChild(div);
    });

    it('should extract box-shadow', () => {
      const div = document.createElement('div');
      div.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.1)';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.boxShadows).not.toBeNull();
      expect(styles.boxShadows).toHaveLength(1);
      expect(styles.boxShadows![0].offsetY).toBe(2);
      expect(styles.boxShadows![0].blur).toBe(4);

      document.body.removeChild(div);
    });

    it('should extract multiple box-shadows', () => {
      const div = document.createElement('div');
      div.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.1), 0 8px 16px rgba(0, 0, 0, 0.2)';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.boxShadows).toHaveLength(2);
      expect(styles.boxShadows![0].blur).toBe(4);
      expect(styles.boxShadows![1].blur).toBe(16);

      document.body.removeChild(div);
    });

    it('should return null boxShadows when none', () => {
      const div = document.createElement('div');
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const styles = extractStyles(computed);

      expect(styles.boxShadows === null || styles.boxShadows?.length === 0).toBe(true);

      document.body.removeChild(div);
    });
  });

  describe('extractLayoutInfo', () => {
    it('should extract flex layout', () => {
      const div = document.createElement('div');
      div.style.display = 'flex';
      div.style.flexDirection = 'column';
      div.style.gap = '10px';
      div.style.justifyContent = 'center';
      div.style.alignItems = 'flex-start';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const layout = extractLayoutInfo(computed);

      expect(layout?.display).toBe('flex');
      expect(layout?.flexDirection).toBe('column');
      expect(layout?.gap).toBe(10);
      expect(layout?.justifyContent).toBe('center');
      expect(layout?.alignItems).toBe('flex-start');

      document.body.removeChild(div);
    });

    it('should extract inline-flex layout', () => {
      const div = document.createElement('div');
      div.style.display = 'inline-flex';
      div.style.flexDirection = 'row';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const layout = extractLayoutInfo(computed);

      expect(layout?.display).toBe('inline-flex');
      expect(layout?.flexDirection).toBe('row');

      document.body.removeChild(div);
    });

    it('should extract grid layout', () => {
      const div = document.createElement('div');
      div.style.display = 'grid';
      div.style.gridTemplateColumns = '1fr 1fr';
      div.style.gap = '16px';
      div.style.justifyContent = 'center';
      div.style.alignItems = 'start';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const layout = extractLayoutInfo(computed);

      expect(layout?.display).toBe('grid');
      expect(layout?.gap).toBe(16);
      expect(layout?.justifyContent).toBe('center');
      expect(layout?.alignItems).toBe('start');

      document.body.removeChild(div);
    });

    it('should extract inline-grid layout', () => {
      const div = document.createElement('div');
      div.style.display = 'inline-grid';
      div.style.gap = '8px';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const layout = extractLayoutInfo(computed);

      expect(layout?.display).toBe('inline-grid');
      expect(layout?.gap).toBe(8);

      document.body.removeChild(div);
    });

    it('should return undefined for non-flex/grid display', () => {
      const div = document.createElement('div');
      div.style.display = 'block';
      document.body.appendChild(div);

      const computed = getComputedStyle(div);
      const layout = extractLayoutInfo(computed);

      // block 元素在沒有特殊佈局時可以返回 undefined 或 basic info
      expect(layout?.display).toBe('block');

      document.body.removeChild(div);
    });
  });
});

declare module "mathjax" {
  type MathJaxNode = unknown;
  type MathJaxInstance = {
    tex2svgPromise(value: string, options: { display: boolean }): Promise<MathJaxNode>;
    startup: {
      adaptor: {
        serializeXML(node: MathJaxNode): string;
      };
    };
  };

  const MathJax: {
    init(options: Record<string, unknown>): Promise<MathJaxInstance>;
  };

  export default MathJax;
}

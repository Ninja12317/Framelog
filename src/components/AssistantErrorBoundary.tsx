import React from 'react';

interface AssistantErrorBoundaryProps {
  children: React.ReactNode;
}

interface AssistantErrorBoundaryState {
  hasError: boolean;
}

/**
 * Isolates the optional FrameLog AI Assistant UI so any runtime failure inside
 * the FAB or multimodal chat sheet fails silently without blanking the main app.
 */
export class AssistantErrorBoundary extends React.Component<
  AssistantErrorBoundaryProps,
  AssistantErrorBoundaryState
> {
  state: AssistantErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AssistantErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.warn('FrameLog AI Assistant isolated error:', error, info.componentStack);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}
